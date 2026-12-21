import Lean

inductive Script where
  | kanji | hiragana | katakana | latin | greek | symbol
  deriving DecidableEq

inductive Previous where
  | boundary | bar | text (s : Script) | gaiji (s : Option Script)

def needsBar (external : Bool) (base : Option Script) (prev : Previous) : Bool :=
  (!external && base.isNone) || match prev with
  | .boundary => false
  | .bar => true
  | .text s => decide (base = some s)
  | .gaiji s => external || decide (base = s)

def scripts : List Script := [.kanji, .hiragana, .katakana, .latin, .greek, .symbol]
def bases := none :: scripts.map some
def predecessors := [.boundary, .bar] ++ scripts.map Previous.text ++ bases.map Previous.gaiji

theorem covers (s : Option Script) (p : Previous) : s ∈ bases ∧ p ∈ predecessors := by
  have full (k : Script) : k ∈ scripts := by cases k <;> decide
  have allBases (b : Option Script) : b ∈ bases := by
    cases b with
    | none => decide
    | some k => exact List.mem_cons_of_mem _ (List.mem_map_of_mem (full k))
  exact ⟨allBases s, by cases p <;> simp [predecessors, full, allBases]⟩

def trailing (s : Script) (xs : List (Option Script)) :=
  (xs.reverse.takeWhile (fun sym => decide (sym = some s))).reverse

theorem trailing_maximal (s : Script) (xs : List (Option Script)) :
    trailing s xs <:+ xs ∧ (∀ c ∈ trailing s xs, c = some s) ∧
    ∀ ys, ys <:+ xs → (∀ c ∈ ys, c = some s) → ys <:+ trailing s xs := by
  refine ⟨?_, ?_, ?_⟩
  · exact List.reverse_prefix.mp (by simpa [trailing] using
      (List.takeWhile_prefix (l := xs.reverse) (fun sym => decide (sym = some s))))
  · intro c hc
    simp only [trailing, List.mem_reverse] at hc
    generalize xs.reverse = cs at hc
    induction cs with
    | nil => simp at hc
    | cons y ys ih =>
      by_cases h : y = some s
      · simp [h] at hc
        exact hc.elim id ih
      · simp [h] at hc
  · rintro ys ⟨front, rfl⟩ all
    have ok (c) (mem : c ∈ ys.reverse) : decide (c = some s) = true :=
      decide_eq_true (all c (List.mem_reverse.mp mem))
    simp [trailing, List.takeWhile_append_of_pos ok]

def previousClass : Previous → Option Script
  | .text s => some s
  | .gaiji s => s
  | .bar | .boundary => none

theorem safe_omission (s : Script) (prev : Previous) (external : Bool) (xs : List (Option Script))
    (base : List (Option Script)) (all : ∀ c ∈ base, c = some s)
    (omission : needsBar external (some s) prev = false) :
    trailing s (xs ++ [previousClass prev] ++ base) = base := by
  have h : previousClass prev ≠ some s := by
    cases prev <;> simp [needsBar, previousClass] at omission ⊢
    · exact Ne.symm omission
    · exact Ne.symm omission.2
  have ok (c) (mem : c ∈ base.reverse) : decide (c = some s) = true :=
    decide_eq_true (all c (List.mem_reverse.mp mem))
  simp [trailing, List.takeWhile_append_of_pos ok, h]

theorem unclassified_omission (external : Bool) (prev : Previous) :
    needsBar external none prev = false ↔
      external = true ∧ (prev = .boundary ∨ ∃ k, prev = .text k) := by
  cases external <;> cases prev <;> simp [needsBar]

theorem adjacent_gaiji (base prev : Option Script) :
    needsBar true base (.gaiji prev) = true := by simp [needsBar]

example : trailing .kanji [some .kanji, some .kanji] ≠ [some .kanji] := by decide

namespace PairStream

inductive Kind where
  | bracket | ruby | angleQuote | tortoise | quote
  deriving DecidableEq

abbrev Frame := Kind × Nat

def ordinary (f : Frame) := decide (f.1 ≠ Kind.bracket)

def newline (stack : List Frame) := stack.takeWhile ordinary

def close (k : Kind) (stack : List Frame) : Option (Nat × List Frame) :=
  let top := if k = .bracket then stack.reverse.dropWhile ordinary else stack.reverse
  match top with
  | (openKind, pos) :: rest => if k = openKind then some (pos, rest.reverse) else none
  | [] => none

theorem close_top (k : Kind) (pos : Nat) (xs : List Frame) :
    close k (xs ++ [(k, pos)]) = some (pos, xs) := by
  by_cases h : k = .bracket <;> simp [close, h, ordinary]

theorem mismatch (k other : Kind) (pos : Nat) (xs : List Frame)
    (regular : k ≠ .bracket) (different : k ≠ other) :
    close k (xs ++ [(other, pos)]) = none := by simp [close, regular, different]

theorem close_nearest (xs nested : List Frame) (pos : Nat)
    (noBracket : ∀ f ∈ nested, ordinary f = true) :
    close .bracket (xs ++ [(.bracket, pos)] ++ nested) = some (pos, xs) := by
  have rev (f) (h : f ∈ nested.reverse) := noBracket f (List.mem_reverse.mp h)
  simp only [close, List.reverse_append, List.dropWhile_append_of_pos rev]
  simp [ordinary]

theorem unwind_outermost (xs nested : List Frame) (pos : Nat)
    (outer : ∀ f ∈ xs, ordinary f = true) :
    newline (xs ++ [(.bracket, pos)] ++ nested) = xs := by
  simp only [newline, List.append_assoc, List.takeWhile_append_of_pos outer]
  simp [ordinary]

def kinds : List Kind := [.bracket, .ruby, .angleQuote, .tortoise, .quote]

theorem all_kinds (k : Kind) : k ∈ kinds := by cases k <;> decide

def stacks : Nat → List (List Frame)
  | 0 => [[]]
  | n + 1 => (stacks n).flatMap fun xs => kinds.map fun k => xs ++ [(k, n)]

def transitions : IO Unit := do
  for depth in [:4] do
    for stack in stacks depth do
      for k in kinds do
        match close k stack with
        | some (pos, rest) => IO.println s!"{pos + 1} {rest.length}"
        | none => IO.println s!"0 {stack.length}"
      IO.println s!"0 {(newline stack).length}"

end PairStream

theorem forward_window (prior rest : List UInt8) (start size : Nat)
    (inside : start + size ≤ prior.length) :
    ((prior ++ rest).drop start).take size = (prior.drop start).take size := by
  rw [List.drop_append_of_le_length (by omega)]
  exact List.take_append_of_le_length (by simp; omega)

example : (([1] ++ [2] : List UInt8).take 2) ≠ [1].take 2 := by decide

namespace Source

theorem utf8_boundary (before body after : List Char) :
    (String.ofList (before ++ body)).utf8ByteSize =
      (String.ofList before).utf8ByteSize + (String.ofList body).utf8ByteSize ∧
    (String.ofList (before ++ body)).utf8ByteSize ≤
      (String.ofList (before ++ body ++ after)).utf8ByteSize := by
  simp [String.ofList_append, String.utf8ByteSize_append]

theorem utf8_progress (before : List Char) (ch : Char) :
    (String.ofList before).utf8ByteSize < (String.ofList (before ++ [ch])).utf8ByteSize := by
  rw [String.ofList_append, String.utf8ByteSize_append]
  apply Nat.lt_add_of_pos_right
  rw [String.ofList_cons, String.utf8ByteSize_append, String.utf8ByteSize_singleton]
  exact Nat.add_pos_left (Char.utf8Size_pos ch) _

def recover : List Nat → List UInt8 → List (List UInt8)
  | [], bytes => [bytes]
  | n :: ns, bytes => bytes.take n :: recover ns (bytes.drop n)

theorem recovery_lossless (lengths : List Nat) (source : List UInt8) :
    (recover lengths source).flatten = source := by
  induction lengths generalizing source with
  | nil => simp [recover]
  | cons n ns ih => simp [recover, ih]

inductive Piece where
  | initialBom | crlf | cr | literal (source : String)
  | accent (source resolved : String) | malformed (source : String)

def meaning : Piece → String
  | .initialBom => ""
  | .crlf | .cr => "\n"
  | .literal s | .malformed s | .accent _ s => s

def normalize : Piece → Piece
  | .initialBom => .literal ""
  | .crlf | .cr => .literal "\n"
  | .accent _ s => .literal s
  | other => other

theorem normalization_preserves (xs : List Piece) :
    (xs.map normalize).map meaning = xs.map meaning := by
  induction xs with
  | nil => rfl
  | cons x xs ih => cases x <;> simp [normalize, meaning, ih]

end Source

namespace Document

variable {α σ β : Type}

def scan (step : σ → α → σ × β) : σ → List α → σ × List β
  | state, [] => (state, [])
  | state, x :: xs =>
    let (nextState, token) := step state x
    let (endState, tokens) := scan step nextState xs
    (endState, token :: tokens)

theorem append_scan (step : σ → α → σ × β) (state : σ) (xs ys : List α) :
    scan step state (xs ++ ys) =
      let left := scan step state xs
      let right := scan step left.1 ys
      (right.1, left.2 ++ right.2) := by
  induction xs generalizing state with
  | nil => simp [scan]
  | cons x xs ih => simp [scan, ih]

theorem reuse_suffix (step : σ → α → σ × β) (state : σ) (before prior replacement after : List α)
    (closed : (scan step state (before ++ prior)).1 =
      (scan step state (before ++ replacement)).1) :
    (scan step state (before ++ replacement ++ after)).2 =
      (scan step state before).2 ++
      (scan step (scan step state before).1 replacement).2 ++
      (scan step (scan step state (before ++ prior)).1 after).2 := by
  rw [closed, append_scan, append_scan step state before replacement]

abbrev Edit := Nat × Nat

def checkedSize (limit len : Nat) : List Edit → Option Nat
  | [] => if len ≤ limit then some len else none
  | (removed, inserted) :: edits =>
    if len ≤ limit ∧ removed ≤ len then
      checkedSize limit (len - removed + inserted) edits
    else none

theorem intermediate_fits (limit len result : Nat) (edits : List Edit)
    (ok : checkedSize limit len edits = some result)
    (xs ys : List Edit) (partition : edits = xs ++ ys) :
    xs.foldl (fun size e => size - e.1 + e.2) len ≤ limit := by
  subst edits
  induction xs generalizing len with
  | nil =>
    simp only [List.nil_append] at ok
    cases ys with
    | nil => simp [checkedSize] at ok; exact ok.1
    | cons e es =>
      simp only [checkedSize] at ok
      split at ok
      · exact ‹len ≤ limit ∧ _›.1
      · contradiction
  | cons e es ih =>
    simp only [List.cons_append, checkedSize] at ok
    split at ok
    · exact ih _ ok
    · contradiction

example : checkedSize 10 10 [(0, 1), (1, 0)] = none := by decide

abbrev Operation (α : Type) := α → Option α

def batch (initial : α) : List (Operation α) → Option α
  | [] => some initial
  | f :: more => (f initial).bind (fun s => batch s more)

def publish (state : α × List α) (changes : List (Operation α)) : α × List α :=
  match batch state.1 changes with
  | none => state
  | some value => (value, state.2 ++ [state.1])

theorem rollback (state : α × List α) (before after : List (Operation α)) (partialState : α)
    (ok : batch state.1 before = some partialState)
    (bad : Operation α) (failure : bad partialState = none) :
    publish state (before ++ bad :: after) = state := by
  unfold publish
  suffices batch state.1 (before ++ bad :: after) = none by simp [this]
  generalize state.1 = initial at ok ⊢
  induction before generalizing initial with
  | nil => simp [batch] at ok; simp [batch, ok, failure]
  | cons f fs ih =>
    cases result : f initial with
    | none => simp [batch, result] at ok
    | some a => simp [batch, result] at ok ⊢; exact ih a ok

theorem snapshots (state : α × List α) (operations : List (List (Operation α))) :
    state.2 <+: (operations.foldl publish state).2 := by
  induction operations generalizing state with
  | nil => simp
  | cons op ops ih =>
    apply List.IsPrefix.trans _ (ih (publish state op))
    unfold publish
    split <;> simp

end Document

def main (args : List String) : IO Unit := do
  if args == ["pairs"] then
    return ← PairStream.transitions
  unless args.isEmpty do throw (IO.userError "unexpected notation model argument")
  for external in [false, true] do
    for base in bases do
      for prev in predecessors do
        IO.println (needsBar external base prev)

run_cmd do
  for name in [``covers, ``trailing_maximal, ``safe_omission,
      ``unclassified_omission, ``adjacent_gaiji, ``PairStream.all_kinds, ``PairStream.close_top,
      ``PairStream.mismatch, ``PairStream.close_nearest, ``PairStream.unwind_outermost,
      ``forward_window, ``Source.utf8_boundary, ``Source.utf8_progress,
      ``Source.recovery_lossless, ``Source.normalization_preserves,
      ``Document.append_scan, ``Document.reuse_suffix, ``Document.intermediate_fits,
      ``Document.rollback, ``Document.snapshots] do
    unless (← Lean.getConstInfo name).isTheorem do throwError "missing proof: {name}"
  for (name, info) in (← Lean.getEnv).constants.map₂.toList do
    if info.isAxiom then throwError "unproved axiom: {name}"
    if info.isTheorem then
      for ax in ← Lean.collectAxioms name do
        unless [``propext, ``Quot.sound, ``Classical.choice].contains ax do
          throwError "{name} depends on unproved axiom: {ax}"

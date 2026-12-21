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

theorem safe_omission (s : Script) (prev : Script) (xs : List (Option Script))
    (base : List (Option Script)) (all : ∀ c ∈ base, c = some s)
    (omission : needsBar false (some s) (.text prev) = false) :
    trailing s (xs ++ [some prev] ++ base) = base := by
  have h : prev ≠ s := by simpa [needsBar, eq_comm] using omission
  have ok (c) (mem : c ∈ base.reverse) : decide (c = some s) = true :=
    decide_eq_true (all c (List.mem_reverse.mp mem))
  simp [trailing, List.takeWhile_append_of_pos ok, h]

example : trailing .kanji [some .kanji, some .kanji] ≠ [some .kanji] := by decide

run_cmd do
  for name in [``covers, ``trailing_maximal, ``safe_omission] do
    unless (← Lean.getConstInfo name).isTheorem do throwError "missing proof: {name}"
  for (name, info) in (← Lean.getEnv).constants.map₂.toList do
    if info.isAxiom then throwError "unproved axiom: {name}"
    if info.isTheorem then
      for ax in ← Lean.collectAxioms name do
        unless [``propext, ``Quot.sound, ``Classical.choice].contains ax do
          throwError "{name} depends on unproved axiom: {ax}"

def main : IO Unit := do
  for external in [false, true] do
    for base in bases do
      for prev in predecessors do
        IO.println (needsBar external base prev)

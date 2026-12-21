---
date: 2026-12-21
---

# Notation proofs separate models from Rust

Status: proposed.

## Context

The [Aozora instructions](https://www.aozora.gr.jp/annotation/etc.html#ruby) group five extra characters with kanji when determining ruby boundaries.
The reader can attach ruby to the last character alone and still reproduce the original bytes of `市ヶ谷《いちがや》`.
Byte equality alone can't establish the intended reading.

## Decision

Use [Lean induction](https://lean-lang.org/theorem_proving_in_lean4/Induction-and-Recursion/) for sequences of arbitrary length and [Kani](https://model-checking.github.io/kani/tutorial-loop-unwinding.html) for bounded Rust execution.
Compare the Rust marker decision with Lean for every ruby class and predecessor.
Repeat the comparison for bases made up entirely of external characters.
Run both checks in the [release gate](fast-pull-request-gate-and-release-gate.md) with [locked tools](0053-locked-native-mise-replaces-docker.md).

## Alternatives

Kani alone checks production code directly but requires loop bounds.
Lean alone leaves the connection to Rust unchecked.

## Consequences

The release job installs a second verifier.
Theorems apply to the modeled transitions and their assumptions.
Check the interpretation of source examples independently.
Revisit the comparison when the parser gains another character class or predecessor.

## Confirmation

Verify that an incorrect marker decision fails the comparison in `just notation-proofs`.
Reject unfinished proofs, unexpected axioms, missing cases, and inconclusive verifier results.

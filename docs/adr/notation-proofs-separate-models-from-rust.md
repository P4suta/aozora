---
date: 2026-12-21
---

# Notation proofs separate models from Rust

Status: proposed.

## Context

Attaching ruby only to the last character preserves the bytes but violates the [Aozora example](https://www.aozora.gr.jp/annotation/etc.html#ruby) in `市ヶ谷《いちがや》`.

## Decision

Use [Lean induction](https://lean-lang.org/theorem_proving_in_lean4/Induction-and-Recursion/) for sequences of arbitrary length and [Kani](https://model-checking.github.io/kani/tutorial-loop-unwinding.html) for bounded Rust execution.
Compare marker decisions across ruby classes, predecessors, and bases consisting entirely of external characters.
Run both checks in the [release gate](fast-pull-request-gate-and-release-gate.md) with [locked tools](0053-locked-native-mise-replaces-docker.md).

## Alternatives

Kani requires loop bounds.
Lean alone leaves Rust unchecked.

## Consequences

The release job installs a second verifier.
Revisit the comparison when adding character classes.

The [model](../../tools/Ruby.lean) assumes classified characters, delimiter kinds, and resolved accents.
Forward references require the entire target before the bracket.
Recovery requires original bytes.

The edit model checks intermediate lengths and preserves snapshots.
Rust tests must check that [suffix reuse](../../crates/aozora/src/incremental.rs) starts in the same state as a full scan.

## Confirmation

Verify that an incorrect marker decision fails the comparison in `just notation-proofs`.
Reject unfinished proofs, unexpected axioms, missing cases, and inconclusive verifier results.

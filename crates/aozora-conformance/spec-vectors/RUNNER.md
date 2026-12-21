# Conformance runner contract

An implementation claims conformance to this specification by passing the test vectors under [`vectors/`](vectors/).
This file defines the contract a runner implements; it is language-agnostic (the vectors are plain JSON + UTF-8 text).

## Vector format

Each `vectors/<name>/vector.json` validates against [`schema/vector.schema.json`](schema/vector.schema.json):

```jsonc
{
  "name": "ruby_explicit",
  "meta": { "feature": "ruby", "level": "must", "spec_section": "6.1", "note": "[provenance:hand-derived §6.1] Explicit base." },
  "source": "明治の頃｜青梅《おうめ》街道沿いに。",
  "expected": {
    "html":      "<p>…</p>\n",                       // §8 reference rendering
    "serialize": "明治の頃｜青梅《おうめ》街道沿いに。", // §7.6 default serialization
    "nodes":     [ { "kind": "ruby", "span": { "start": 12, "end": 36 } } ],
    "pairs":     [ { "kind": "ruby", "open": {…}, "close": {…} } ],
    "diagnostics": [ /* §9; [] means none */ ]
  }
}
```

All byte offsets are half-open ranges in the **decoded source before pre-processing**, measured in **UTF-8 bytes** (§3.5).
The `source` field is that decoded input, including any BOM, original line endings, and accent digraphs.
Processors MUST map internal sanitized-source offsets back to this source coordinate space before comparing nodes, pairs, or diagnostics.

## Procedure

For each vector, the runner:

1. parses `source` per this specification;
2. produces the projections it supports (`nodes`, `pairs`, `serialize`,
   `diagnostics`, and optionally `html`);
3. compares each projection present in `expected`.

The suite supplies all five projections for every `must` vector.
An empty array asserts that the projection contains no entries.
The runner MUST reject a missing required field or a vector without a comparable normative projection.
It MUST compare `nodes`, `pairs`, and `diagnostics` for every `must` vector.
Compare `serialize` when the processor supports serialization.
An internal processor error fails the run at every level.

## Pass / fail by level (§10)

- **`must`** — every comparable **normative** projection (`serialize`,
  `nodes`, `pairs`, `diagnostics`) MUST match exactly; any mismatch is a conformance failure.
  (`html` is informative — see Comparison rules.)
- **`should`** — projections SHOULD match; a mismatch is a reported warning,
  not a failure, and MUST be justified.
- **`may`** — informational; divergence is permitted.

## Comparison rules

- `serialize`: byte-exact string equality (including a trailing newline if present).
- `nodes` / `pairs` / `diagnostics`: order-sensitive deep equality.
  Each `diagnostic` matches on `code`, `severity`, and (when present) `span`.
- Spans match on `{start, end}`.
- `html`: byte-exact when compared, but **informative** — the §8 reference rendering is non-normative (a conforming processor MAY target a different presentation), so an `html` mismatch is always a **warning**, never a conformance failure, regardless of the vector's level.

## Provenance

The `serialize` projection compares default serialization (§7.6).
Well-formed input follows the canonical notation-family rules.
If parsing reports `unclosed-bracket`, `mismatched-container-close`, or `nested-ruby`, `serialize` MUST equal the entire `source` string byte-for-byte, including its BOM, line endings, and accent spelling.
An explicitly requested normalization operation may rewrite input but does not define this projection.

The `expected` values are derived from the normative prose — the §6 notation definitions, the §7 structural model, and the §9 diagnostic catalogue — and cross-checked against the official 青空文庫 annotation reference and real corpus text, **not** read back from any single processor's output.
This keeps the corpus from silently encoding one processor's bugs as the specification —
a vector only means something if a processor can fail it.

**Every** vector records its provenance in `meta.note`, tagged `[provenance:hand-derived §X + AOZORA-ANNOTATION <date>] …`: the governing section(s), the official behaviour it pins, and (where applicable) what was corrected away from an earlier implementation-derived draft.
This is **enforced, not merely conventional**: the schema makes `meta.note` REQUIRED and constrains it to begin with `[provenance:`, and `tools/validate_vectors.py` (run in CI) rejects any vector that lacks it — so a bare vector cannot regress the corpus back toward circularity.
A vector may additionally cite a real corpus fragment via `meta.corpus { work, line }`; when `$AOZORA_CORPUS_ROOT` is set the validator confirms the `source` actually occurs in that file (corpus-verify), turning the provenance claim into a checked fact.

## Notes for a consuming implementation

An implementation SHOULD pin a tagged release (`vX.Y.Z`) of this specification — a git revision also works — and run the vectors in its own CI, failing on any `must` mismatch.
This is how the specification acts as the master: the prose, the examples, and the implementation cannot drift apart without a red build.
The vector corpus is maintained in this repository.
Vectors are hand-authored and -audited from the specification and the real corpus; they are deliberately **not** generated from any processor's output.
(An earlier `tools/import_vectors.py` did exactly that —
collapsing a processor's golden fixtures into vectors — and has been removed: a vector imported from the implementation it is meant to test cannot, by construction, fail that implementation.)

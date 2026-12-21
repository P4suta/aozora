---
date: 2026-12-21
---

# Paired upright text with gaiji

## Status

Proposed successor to the paired range decision in [ADR-0027](0027-core-parser-notation-purification.md).

## Context

The [annotation guide](https://www.aozora.gr.jp/annotation/etc.html#tatechu_yoko) encloses a gaiji and its parentheses in one horizontal span.
The [text corpus](https://github.com/P4suta/aozorabunko_text/tree/2829114397cedb8de96d5c0b5bd8f5279075cda2) also contains paired numerals with fractional gaiji in `神仙道と科学`.

## Decision

Under §6.3, fold matching markers around inline content with a gaiji on one line into a single `combineUpright` node.
Keep the paired spelling when saving.
Preserve unmatched markers and ranges without gaiji as ordinary directives.
The line boundary limits the effect of a missing close during editing.

## Alternatives

Keeping both directives hidden loses the official example's typography.
Restoring a general block container changes the wire vocabulary and accepts ranges across paragraphs without supporting guidance.

## Consequences

Existing consumers can render the target with the forward form's node kind.
Revisit the restriction if the guide defines paired text without gaiji or across lines.

## Confirmation

Check the example's original span, rendered gaiji, and saved spelling after reparsing.
Check that a newline or missing marker prevents the fold.

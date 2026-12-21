---
date: 2026-12-21
---

# Convert playground documents in the browser

Status: proposed.

## Context

[Authors need portable documents](https://github.com/P4suta/aozora/issues/442).
The [playground](0055-spectrum-playground-ui-is-canonical-here.md) keeps drafts on the device.
The [CLI](../../crates/aozora-cli/src/main.rs) runs Pandoc as a separate process.

## Decision

Add commands to the Aozora adapter.
Use the renderer to prepare LaTeX, [electronic publications](https://www.w3.org/TR/epub-33/), and printable text without external resources.
Use the existing `fflate` dependency for archives.
The [spelling checker](../../_typos.toml) recognizes the registered package extension `.opf`.
Let authors save the source for Pandoc and choose PDF in the browser print dialog.
Convert simple Markdown and reStructuredText selections in one undoable edit.

## Alternatives

Keeping conversion in the CLI excludes authors who only use the browser.
A conversion service would receive unpublished drafts.

## Consequences

Exports preserve text and ruby but omit some layout.
PDF availability depends on the device.
Revisit direct Pandoc export when a local browser build fits the [bundle budget](../../playground/scripts/check-bundle-budget.ts).

## Confirmation

Test the command palette with the real parser.
Check archive contents, LaTeX escaping, and undo after conversion.

---
date: 2026-12-21
---

# Run Pandoc writers from a local module

Status: proposed.

## Context

[Authors need browser exports](https://github.com/P4suta/aozora/issues/754) without uploading drafts or installing a command line tool.
The compressed [Pandoc module](https://github.com/jgm/pandoc/releases/tag/3.15) exceeds the [bundle limit](../../playground/scripts/check-bundle-budget.ts).

## Decision

Use the [command palette](0055-spectrum-playground-ui-is-canonical-here.md) to open a [file picker](https://html.spec.whatwg.org/multipage/input.html#file-upload-state-(type=file)).
Verify the size and [SHA-256 digest](https://www.w3.org/TR/WebCryptoAPI/#SubtleCrypto-method-digest) of the selected bytes before compilation.
Keep the module in memory for the tab.
Run each writer in a separate [worker](https://html.spec.whatwg.org/multipage/workers.html) with an in-memory file system.
Report failures through [Spectrum](https://react-spectrum.adobe.com/Toast).

## Alternatives

The CLI requires a local installation.
Hosting the module would add a large download and require distribution of Pandoc.

## Consequences

Authors need a matching release file and enough memory to run the writer.
The HTML input loses some notation detail.
Reconsider bundling if a redistributable module fits the budget.

## Confirmation

Reject a modified module before running any code from the file.
Convert Japanese text into a document with the official module while blocking external requests.
Check the download and the production bundle limits.

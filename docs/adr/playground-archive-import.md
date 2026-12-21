---
date: 2026-12-21
---

# Open local archives and a bundled Aozora Bunko work

Status: proposed.

## Context

[Work import](https://github.com/P4suta/aozora/issues/444) must preserve drafts and the [playground policy](0055-spectrum-playground-ui-is-canonical-here.md).
The ZIP links on [card 56656](https://www.aozora.gr.jp/cards/000363/card56656.html) and [card 773](https://www.aozora.gr.jp/cards/000148/card773.html) return no [cross-origin permission](https://fetch.spec.whatwg.org/#http-access-control-allow-origin).
The first archive matches the [repository copy](../../spec/aozora/fixtures/56656/input.zip) byte for byte.

## Decision

Use the first ZIP URL as a key for the bundled archive.
Fetch only the local asset without credentials or redirects.
Accept other works through a [file picker](https://react-aria.adobe.com/FileTrigger).
Limit archive bytes and [streamed output](https://github.com/101arrowz/fflate#zip), decode one text file as [Shift_JIS](https://encoding.spec.whatwg.org/#shift_jis-decoder), and open it in a separate document.

## Alternatives

Expanding [connect-src](https://www.w3.org/TR/CSP3/#directive-connect-src) cannot grant cross-origin access.
A proxy would need a server and would see reading choices.

## Consequences

The bundled work adds a static asset.
Readers must download other archives before choosing a file.
Revisit direct access if Aozora Bunko permits browser requests from the playground.

## Confirmation

Check the bundled chapter against the original headings.
Reject unsupported URLs, malformed text, ambiguous archives, and oversized output.
Verify that failed imports leave the editor and saved documents intact.

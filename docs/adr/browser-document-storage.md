---
date: 2026-12-21
---

# Store playground documents in IndexedDB

Status: proposed.

## Context

[Multiple documents](https://github.com/P4suta/aozora/issues/441) need more space than a single draft.
Opening a shared link or sample must preserve local edits.

## Decision

Keep persistence in the [shared playground](0055-spectrum-playground-ui-is-canonical-here.md).
Use an [IndexedDB transaction](https://www.w3.org/TR/IndexedDB-3/#transaction-construct) to save the documents and active selection together for each product.
Import the existing draft and retain local storage as a fallback.
Open shared text and samples in separate [tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/).
Only Share writes the active text and supported editor settings to the URL fragment.

## Alternatives

Local storage alone can save small drafts synchronously.
Serializing all documents on the main thread blocks editing and risks exceeding the storage quota.

## Consequences

Restoration is asynchronous and must preserve edits made during startup.
Concurrent windows can overwrite one another.
Revisit conflict detection if simultaneous editing becomes a requirement.

## Confirmation

Switch documents before autosave and reload after saving.
Check that each document retains its text and that sharing excludes inactive documents.
Verify recovery with IndexedDB unavailable.

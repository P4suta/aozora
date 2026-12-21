---
date: 2026-12-21
---

# Keep undo history in the editing tab

Status: proposed.

## Context

[Saved documents](browser-document-storage.md) restore text after a reload.
Proofreaders also need to undo and redo edits without mixing changes from different drafts.

## Decision

Store [CodeMirror history](https://github.com/codemirror/commands/blob/main/src/history.ts) and the selection through the [shared playground](0055-spectrum-playground-ui-is-canonical-here.md).
Use [session storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage) keyed by product and document slot.
Restore the [editor state](https://github.com/codemirror/state/blob/main/src/state.ts) only when the saved source matches the open document exactly.

## Alternatives

IndexedDB could keep deleted text across browser sessions.
It would also share undo stacks between windows that edit the same draft independently.

## Consequences

A reload can restore history within the tab.
Closing the tab ends the session.
If storage fails or the history exceeds the size limit, keep editing the document without saving its undo stack.
Revisit the key if document slots can move or disappear.

## Confirmation

Undo after a reload and redo after another reload.
Check equal drafts in separate slots, changed source text, and damaged storage.
Verify that shared links contain no history.

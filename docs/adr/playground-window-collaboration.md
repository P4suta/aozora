---
date: 2026-12-21
---

# Collaborate in a second playground window

Status: proposed.

## Context

[Collaborative editing](https://github.com/P4suta/aozora/issues/443) needs a live document.
Independent windows can overwrite the [stored workspace](browser-document-storage.md).
The [playground](0055-spectrum-playground-ui-is-canonical-here.md) runs on static hosting.

## Decision

Add an explicit [action](https://react-spectrum.adobe.com/ActionButton) to the command palette.
Open a guest editor for the active document in the same browser.
Check the origin and the sending window before transferring a [message port](https://developer.mozilla.org/en-US/docs/Web/API/MessageChannel).
Exchange [Yjs updates](https://docs.yjs.dev/api/document-updates) over the port.
Only the original window loads and saves the workspace.
End the session when either window leaves or the host switches documents.

## Alternatives

Share links capture a snapshot and require manual reconciliation.
A network service would support separate devices but would need access control and permission to send drafts.

## Consequences

Each window retains its own undo history.
Closing a window can interrupt pending edits.
Revisit transport and persistence if authors need collaboration across devices.

## Confirmation

Edit concurrently in both windows and undo a local edit.
Verify convergence, [connection feedback](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html), host recovery after reload, and isolation after a document switch.
Reject messages from other windows or origins.

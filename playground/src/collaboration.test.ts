import { undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { expect, it } from 'vitest';

import { createEditor } from './editor-controller';

function nextUpdate(port: MessagePort) {
  return new Promise<void>((resolve) =>
    port.addEventListener('message', () => resolve(), { once: true }),
  );
}

async function setupEditorDocument() {
  if (!globalThis.document) {
    const dom = 'happy-dom';
    const { Window } = await import(dom);
    const window = new Window();
    const { document, MutationObserver, ResizeObserver } = window;
    Object.assign(globalThis, {
      window,
      document,
      MutationObserver,
      ResizeObserver,
    });
  }
}

function mount(text: string) {
  const node = document.createElement('div');
  const editor = createEditor(node, text, () => {});
  const view = EditorView.findFromDOM(node.querySelector('.cm-content')!)!;
  return { editor, view, text: () => view.state.doc.toString() };
}

it('keeps the selected ruby base after leaving a session', async () => {
  await setupEditorDocument();
  const host = mount('春の青空。');
  const session = new AbortController();
  const { port1, port2 } = new MessageChannel();
  try {
    host.editor.revealRange({ start: 2, end: 4 });
    await host.editor.collaborate?.(port1, 'host', session.signal);
    session.abort();
    expect(host.editor.runCommand('aozora.wrap.ruby')).toBe(true);
    expect(host.text()).toBe('春の｜青空《》。');
    expect(host.view.state.selection.main.head).toBe('春の｜青空《'.length);
  } finally {
    session.abort();
    host.editor.destroy();
    port1.close();
    port2.close();
  }
});

it('synchronizes concurrent edits while keeping undo local', async () => {
  await setupEditorDocument();
  const host = mount('青𠀋');
  const guest = mount('');
  const session = new AbortController();
  const { port1, port2 } = new MessageChannel();
  try {
    await Promise.all([
      host.editor.collaborate?.(port1, 'host', session.signal),
      guest.editor.collaborate?.(port2, 'guest', session.signal),
    ]);
    expect(guest.text()).toBe('青𠀋');
    host.view.dispatch({ changes: { from: 0, insert: '朝' } });
    guest.editor.setSetting('halfWidthConversion', false);
    guest.view.dispatch({ changes: { from: 3, insert: '[' } });
    await Promise.all([nextUpdate(port1), nextUpdate(port2)]);
    expect(host.text()).toBe('朝青𠀋[');
    expect(guest.text()).toBe(host.text());
    expect(undo(host.view)).toBe(true);
    await nextUpdate(port2);
    expect(guest.text()).toBe('青𠀋[');
    const queued = nextUpdate(port1);
    guest.view.dispatch({ changes: { from: 0, insert: '遅延' } });
    session.abort();
    host.editor.setValue('別の文書');
    await queued;
    expect(host.text()).toBe('別の文書');
  } finally {
    session.abort();
    host.editor.destroy();
    guest.editor.destroy();
    port1.close();
    port2.close();
  }
});

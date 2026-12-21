import { Compartment, StateEffect, Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import * as Y from 'yjs';

import { remoteChanges } from './utils';

const binding = new Compartment();

export function collaborate(
  view: EditorView,
  port: MessagePort,
  role: 'host' | 'guest',
  signal: AbortSignal,
): Promise<void> {
  signal.throwIfAborted();
  const doc = new Y.Doc();
  const text = doc.getText();
  const listener = EditorView.updateListener.of((update) => {
    if (
      !update.docChanged ||
      update.transactions.some((tr) => tr.annotation(Transaction.remote))
    )
      return;
    doc.transact(() => {
      update.changes.iterChanges((from, to, start, _end, inserted) => {
        if (to > from) text.delete(start, to - from);
        if (inserted.length) text.insert(start, inserted.toString());
      });
    }, view);
  });
  view.dispatch({
    effects: binding.get(view.state)
      ? binding.reconfigure(listener)
      : StateEffect.appendConfig.of(binding.of(listener)),
  });
  text.observe((event, transaction) => {
    if (transaction.origin !== port) return;
    view.dispatch({
      changes: remoteChanges(event),
      annotations: [
        Transaction.remote.of(true),
        Transaction.addToHistory.of(false),
      ],
      filter: false,
    });
  });
  if (role === 'host') {
    text.insert(0, view.state.doc.toString());
    port.postMessage(Y.encodeStateAsUpdate(doc));
  }
  doc.on('update', (data: Uint8Array, origin: unknown) => {
    if (origin !== port) port.postMessage(data);
  });
  return new Promise((resolve, reject) => {
    signal.addEventListener(
      'abort',
      () => {
        port.onmessage = null;
        view.dispatch({ effects: binding.reconfigure([]) });
        doc.destroy();
        reject(signal.reason);
      },
      { once: true },
    );
    port.onmessage = ({ data }) => {
      if (!(data instanceof Uint8Array)) return;
      Y.applyUpdate(doc, data, port);
      resolve();
    };
    if (role === 'host') resolve();
  });
}

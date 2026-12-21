import { EditorState } from '@codemirror/state';
import { expect, it } from 'vitest';
import * as Y from 'yjs';

import * as utils from './utils';

it('maps Yjs replacements to CodeMirror offsets across lines', () => {
  const doc = new Y.Doc();
  const text = doc.getText();
  text.insert(0, '青𠀋\n朝');
  let state = EditorState.create({ doc: text.toString() });
  text.observe((event) => {
    state = state.update({ changes: utils.remoteChanges?.(event) }).state;
  });
  doc.transact(() => {
    text.delete(3, 1);
    text.insert(3, 'と');
    text.insert(0, '空');
  });
  expect(state.doc.toString()).toBe('空青𠀋と朝');
  doc.destroy();
});

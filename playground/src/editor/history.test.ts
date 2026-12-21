import { history, historyField, redo, undo } from '@codemirror/commands';
import { EditorState, type Transaction } from '@codemirror/state';
import { expect, it } from 'vitest';
import * as editor from './index';

it('restores CodeMirror undo and redo after a reload', () => {
  const base = EditorState.create({ doc: '雨', extensions: history() });
  const changed = base.update({
    changes: { from: 1, insert: '《あめ》' },
  }).state;
  const fields = { history: historyField };
  const snapshot = JSON.parse(JSON.stringify(changed.toJSON(fields)));
  const restore = editor.createEditorState;
  let state = restore?.({ initialValue: '雨《あめ》' }, snapshot) ?? base;
  const dispatch = (tr: Transaction) => {
    state = tr.state;
  };
  expect(undo({ state, dispatch })).toBe(true);
  expect(state.doc.toString()).toBe('雨');
  state = restore({ initialValue: '雨' }, state.toJSON(fields));
  expect(redo({ state, dispatch })).toBe(true);
  expect(state.doc.toString()).toBe('雨《あめ》');
  state = restore({ initialValue: '雨' }, { doc: '雨', history: {} });
  expect(undo({ state, dispatch })).toBe(false);
});

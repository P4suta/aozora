import { redo, undo, undoDepth } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createEditor } from './editor-controller';

let controller: ReturnType<typeof createEditor> | null = null;

afterEach(() => {
  controller?.destroy();
  controller = null;
});

it('keeps undo stacks separate across equal drafts', () => {
  const parent = document.createElement('div');
  controller = createEditor(parent, '雨', () => {});
  controller.setValue('雨', 0);
  const content = parent.querySelector<HTMLElement>('.cm-content');
  if (!content) throw new Error('Missing editor');
  const view = EditorView.findFromDOM(content);
  if (!view) throw new Error('Missing view');
  view.dispatch({ changes: { from: 1, insert: '音' } });
  controller.setValue('雨音', 1);
  expect(undoDepth(view.state)).toBe(0);
  controller.setValue('雨音', 0);
  expect(undo(view)).toBe(true);
  expect(view.state.doc.toString()).toBe('雨');
  controller.destroy();
  controller = createEditor(parent, '雨', () => {});
  controller.setValue('雨', 0);
  const next = parent.querySelector<HTMLElement>('.cm-content');
  if (!next) throw new Error('Missing restored editor');
  const restored = EditorView.findFromDOM(next);
  if (!restored) throw new Error('Missing restored view');
  expect(undoDepth(restored.state)).toBe(0);
  expect(redo(restored)).toBe(true);
  expect(restored.state.doc.toString()).toBe('雨音');
});

describe('editor controller', () => {
  it('does not add externally restored source to undo history', () => {
    const onChange = vi.fn();
    const parent = document.createElement('div');
    document.body.append(parent);
    controller = createEditor(parent, 'initial sample', onChange);
    const content = parent.querySelector('.cm-content');
    if (!(content instanceof HTMLElement)) {
      throw new Error('CodeMirror content was not created');
    }
    const view = EditorView.findFromDOM(content);
    if (!view) throw new Error('CodeMirror view was not found');

    controller.setValue('restored draft');

    expect(view.state.doc.toString()).toBe('restored draft');
    expect(undoDepth(view.state)).toBe(0);
    expect(undo(view)).toBe(false);
    expect(view.state.doc.toString()).toBe('restored draft');
    expect(onChange).not.toHaveBeenCalled();
    parent.remove();
  });
});

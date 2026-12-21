import { expect, it } from 'vitest';
import * as controller from './editor-controller';

function pane() {
  return Object.assign(new EventTarget(), {
    clientWidth: 100,
    clientHeight: 100,
    scrollHeight: 500,
    scrollWidth: 900,
    scrollLeft: 0,
    scrollTop: 0,
  });
}

it('aligns newly rendered columns after typing', () => {
  const editor = pane();
  const preview = Object.assign(pane(), {
    firstElementChild: new EventTarget() as Element,
    scrollWidth: 100,
  });
  let resize = () => {};
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'ResizeObserver',
  );
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  });
  try {
    const stop = controller.syncScroll(editor, preview, 'vertical');
    editor.scrollTop = 200;
    editor.dispatchEvent(new Event('scroll'));
    preview.scrollWidth = 900;
    resize();
    expect(preview.scrollLeft).toBe(-400);
    stop();
  } finally {
    if (original) Object.defineProperty(globalThis, 'ResizeObserver', original);
    else Reflect.deleteProperty(globalThis, 'ResizeObserver');
  }
});

it('synchronizes both panes in horizontal and vertical text', () => {
  const editor = pane();
  const preview = pane();
  editor.scrollTop = 100;
  const stop = controller.syncScroll?.(editor, preview, 'vertical');
  expect(preview.scrollLeft).toBe(-200);
  preview.scrollLeft = -600;
  preview.dispatchEvent(new Event('scroll'));
  expect(editor.scrollTop).toBe(300);
  stop();
  editor.scrollTop = 200;
  editor.dispatchEvent(new Event('scroll'));
  expect(preview.scrollLeft).toBe(-600);
  preview.scrollHeight = 300;
  const unlink = controller.syncScroll(editor, preview, 'horizontal');
  expect(preview.scrollTop).toBe(100);
  preview.scrollTop = 200;
  preview.dispatchEvent(new Event('scroll'));
  expect(editor.scrollTop).toBe(400);
  unlink();
});

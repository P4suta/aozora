import type {
  EditorController,
  TextRange,
  WritingDirection,
} from '@aozora/playground-ui';
import { forceLinting } from '@codemirror/lint';
import { Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import {
  aozoraEngineExtensions,
  aozoraLocaleExtensions,
  createAozoraEditor,
  engineFeaturesCompartment,
  externalUpdate,
  getWrapCommand,
  halfWidthCompartment,
  inlayHintsCompartment,
  localeCompartment,
  parserStateField,
} from './editor';
import { aozoraInlayHints } from './editor/inlayHints';
import { halfToFullWidthFilter } from './editor/onType';
import { runPandoc } from './pandoc/commands';

export interface EngineAwareEditorController extends EditorController {
  enableEngineFeatures(): void;
  refreshLocale(): void;
}

type Pane = EventTarget & {
  readonly firstElementChild?: Element | null;
} & Pick<
    HTMLElement,
    | 'clientHeight'
    | 'clientWidth'
    | 'scrollTop'
    | 'scrollLeft'
    | 'scrollHeight'
    | 'scrollWidth'
  >;

export function syncScroll(
  editor: Pane,
  preview: Pane,
  direction: WritingDirection,
): () => void {
  const vertical = direction === 'vertical';
  const axis = vertical ? 'scrollLeft' : 'scrollTop';
  let pending: { pane: Pane; position: number } | undefined;
  const sync = (fromEditor: boolean) => {
    const source = fromEditor ? editor : preview;
    const position = fromEditor ? editor.scrollTop : preview[axis];
    if (source === pending?.pane && position === pending.position) {
      pending = undefined;
      return;
    }
    const height = editor.scrollHeight - editor.clientHeight;
    const range = vertical
      ? preview.clientWidth - preview.scrollWidth
      : preview.scrollHeight - preview.clientHeight;
    if (height <= 0 || !range) return;
    const target = fromEditor ? preview : editor;
    const property = fromEditor ? axis : 'scrollTop';
    const next = fromEditor
      ? (editor.scrollTop / height) * range
      : (preview[axis] / range) * height;
    if (Math.abs(target[property] - next) > 0.5) {
      target[property] = next;
      pending = { pane: target, position: target[property] };
    }
  };
  const fromEditor = () => sync(true);
  const fromPreview = () => sync(false);
  const content = preview.firstElementChild;
  const observer = content ? new ResizeObserver(fromEditor) : undefined;
  if (content) observer?.observe(content);
  editor.addEventListener('scroll', fromEditor);
  preview.addEventListener('scroll', fromPreview);
  fromEditor();
  return () => {
    observer?.disconnect();
    editor.removeEventListener('scroll', fromEditor);
    preview.removeEventListener('scroll', fromPreview);
  };
}

export function createEditor(
  parent: HTMLElement,
  initialValue: string,
  onChange: (value: string) => void,
  engineReady = false,
): EngineAwareEditorController {
  const view = createAozoraEditor({
    parent,
    initialValue,
    onChange,
  });
  let engineFeaturesEnabled = false;
  let inlayHintsEnabled = true;

  const enableEngineFeatures = () => {
    if (engineFeaturesEnabled) return;
    view.dispatch({
      effects: engineFeaturesCompartment.reconfigure(
        aozoraEngineExtensions(inlayHintsEnabled),
      ),
    });
    engineFeaturesEnabled = true;
  };
  if (engineReady) enableEngineFeatures();

  return {
    enableEngineFeatures,
    syncScroll: (preview, direction) =>
      syncScroll(view.scrollDOM, preview, direction),
    refreshLocale() {
      view.dispatch({
        effects: localeCompartment.reconfigure(aozoraLocaleExtensions()),
      });
      forceLinting(view);
    },
    setValue(value: string) {
      const current = view.state.doc.toString();
      if (current === value) return;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        annotations: [
          externalUpdate.of(true),
          Transaction.addToHistory.of(false),
        ],
      });
    },
    focus: () => view.focus(),
    revealRange(range: TextRange) {
      const from = Math.max(0, Math.min(range.start, view.state.doc.length));
      const to = Math.max(from, Math.min(range.end, view.state.doc.length));
      view.dispatch({
        selection: { anchor: from, head: to },
        effects: EditorView.scrollIntoView(from, { y: 'center' }),
      });
    },
    runCommand(commandId: string) {
      if (commandId.startsWith('aozora.pandoc.')) {
        return runPandoc(
          parent.ownerDocument,
          commandId.slice('aozora.pandoc.'.length),
          view.state.field(parserStateField, false)?.doc?.toHtml(),
        );
      }
      return getWrapCommand(commandId)?.(view) ?? false;
    },
    setSetting(settingId: string, enabled: boolean) {
      if (settingId === 'halfWidthConversion') {
        view.dispatch({
          effects: halfWidthCompartment.reconfigure(
            enabled ? halfToFullWidthFilter : [],
          ),
        });
      } else if (settingId === 'gaijiInlayHints') {
        inlayHintsEnabled = enabled;
        if (!engineFeaturesEnabled) return;
        view.dispatch({
          effects: inlayHintsCompartment.reconfigure(
            enabled ? aozoraInlayHints : [],
          ),
        });
      }
    },
    destroy() {
      view.state.field(parserStateField, false)?.doc?.free();
      view.destroy();
    },
  };
}

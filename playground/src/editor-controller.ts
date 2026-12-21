import type {
  EditorController,
  TextRange,
  WritingDirection,
} from '@aozora/playground-ui';
import { editorHistory } from '@aozora/playground-ui/storage';
import { historyField } from '@codemirror/commands';
import { forceLinting } from '@codemirror/lint';
import { EditorView } from '@codemirror/view';

import {
  aozoraEngineExtensions,
  aozoraLocaleExtensions,
  createAozoraEditor,
  createEditorState,
  engineFeaturesCompartment,
  getWrapCommand,
  halfWidthCompartment,
  inlayHintsCompartment,
  localeCompartment,
  parserStateField,
} from './editor';
import { aozoraInlayHints } from './editor/inlayHints';
import { halfToFullWidthFilter } from './editor/onType';
import { epub } from './epub';
import { runPandoc } from './pandoc/commands';
import { exportPage, toLatex } from './printable';

export function publication(
  format: 'txt' | 'tex' | 'epub',
  doc: Document,
  content: string,
) {
  if (format === 'txt')
    return new Blob([content], { type: 'text/plain;charset=utf-8' });
  const page = exportPage(doc, content);
  if (format === 'epub')
    return epub(page, new doc.defaultView!.XMLSerializer());
  return new Blob([toLatex(page)], { type: 'application/x-tex' });
}

export function exportDocument(
  format: string,
  doc: Document,
  source: string,
  html?: string,
) {
  if (format !== 'txt' && html === undefined) return false;
  if (format === 'pdf') {
    if (!doc.defaultView?.print) return false;
    const frame = doc.createElement('iframe');
    frame.hidden = true;
    doc.body.append(frame);
    const paper = frame.contentDocument;
    const printer = frame.contentWindow;
    if (!paper || !printer?.print) {
      frame.remove();
      return false;
    }
    paper.documentElement.lang = 'ja';
    paper.title = 'Aozora';
    paper.body.replaceChildren(exportPage(doc, html!));
    printer.addEventListener('afterprint', () => frame.remove(), {
      once: true,
    });
    printer.print();
    return true;
  }
  if (format !== 'txt' && format !== 'epub' && format !== 'tex') return false;
  const file = publication(format, doc, format === 'txt' ? source : html!);
  const link = doc.createElement('a');
  link.download = `aozora.${format}`;
  link.href = URL.createObjectURL(file);
  try {
    link.click();
  } finally {
    doc.defaultView!.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return true;
}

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
  let slot: number | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (pending === undefined) return;
    clearTimeout(pending);
    pending = undefined;
    if (slot === undefined) return;
    editorHistory('aozora', slot).save(
      view.state.toJSON({ history: historyField }),
    );
  };
  const changed = (text: string) => {
    clearTimeout(pending);
    pending = setTimeout(flush, 300);
    onChange(text);
  };
  const view = createAozoraEditor({ parent, initialValue, onChange: changed });
  window.addEventListener('pagehide', flush);
  let engineFeaturesEnabled = false;
  let inlayHintsEnabled = true;
  let halfWidthEnabled = true;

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
    async collaborate(port, role, signal) {
      const { collaborate } = await import('./editor/collaboration');
      return collaborate(view, port, role, signal);
    },
    syncScroll: (preview, direction) =>
      syncScroll(view.scrollDOM, preview, direction),
    refreshLocale() {
      view.dispatch({
        effects: localeCompartment.reconfigure(aozoraLocaleExtensions()),
      });
      forceLinting(view);
    },
    setValue(value: string, documentSlot = 0) {
      const same = view.state.doc.toString() === value;
      if (same && slot === documentSlot) return;
      flush();
      const first = slot === undefined;
      slot = documentSlot;
      const snapshot = editorHistory('aozora', slot).read(value);
      if (first && same && !snapshot) return;
      const state = createEditorState(
        { initialValue: value, onChange: changed },
        snapshot,
      );
      view.state.field(parserStateField, false)?.doc?.free();
      view.setState(state);
      if (engineFeaturesEnabled) {
        engineFeaturesEnabled = false;
        enableEngineFeatures();
      }
      if (!halfWidthEnabled) {
        view.dispatch({ effects: halfWidthCompartment.reconfigure([]) });
      }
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
      if (commandId.startsWith('aozora.export.')) {
        const format = commandId.slice('aozora.export.'.length);
        return exportDocument(
          format,
          parent.ownerDocument,
          view.state.doc.toString(),
          format === 'txt'
            ? undefined
            : view.state.field(parserStateField, false)?.doc?.toHtml(),
        );
      }
      return getWrapCommand(commandId)?.(view) ?? false;
    },
    setSetting(settingId: string, enabled: boolean) {
      if (settingId === 'halfWidthConversion') {
        halfWidthEnabled = enabled;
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
      window.removeEventListener('pagehide', flush);
      flush();
      view.state.field(parserStateField, false)?.doc?.free();
      view.destroy();
    },
  };
}

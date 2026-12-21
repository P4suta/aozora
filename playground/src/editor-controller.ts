import type { EditorController, TextRange } from '@aozora/playground-ui';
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
import { epub } from './epub';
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

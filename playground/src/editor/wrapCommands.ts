import type { Command, EditorView, KeyBinding } from '@codemirror/view';

export interface WrapShape {
  id: string;
  /** Uses `BASE` for the selection and `${0}` for the final cursor. */
  template: string;
}

export const WRAP_SHAPES: readonly WrapShape[] = [
  { id: 'aozora.wrap.ruby', template: '｜BASE《${0}》' },
  {
    id: 'aozora.wrap.angleQuote',
    template: '≪BASE≫${0}',
  },
  {
    id: 'aozora.wrap.bouten',
    template: 'BASE［＃「BASE」に傍点］${0}',
  },
  {
    id: 'aozora.wrap.kagikakko',
    template: '「BASE」${0}',
  },
  {
    id: 'aozora.wrap.kikkou',
    template: '〔BASE〕${0}',
  },
  {
    id: 'aozora.wrap.chuki',
    template: '［＃BASE］${0}',
  },
] as const;

/** Empty selections substitute an empty `BASE` and keep the `${0}` cursor position. */
export function wrapCommand(shape: WrapShape): Command {
  return (view: EditorView) => {
    const sel = view.state.selection.main;
    const selected = view.state.sliceDoc(sel.from, sel.to);
    const marker = '${0}';
    const markerOffset = shape.template.indexOf(marker);
    const beforeMarker =
      markerOffset < 0 ? shape.template : shape.template.slice(0, markerOffset);
    const afterMarker =
      markerOffset < 0
        ? ''
        : shape.template.slice(markerOffset + marker.length);
    const beforeCursor = beforeMarker.split('BASE').join(selected);
    const replacement = beforeCursor + afterMarker.split('BASE').join(selected);
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert: replacement },
      selection: {
        anchor:
          sel.from +
          (markerOffset < 0 ? replacement.length : beforeCursor.length),
      },
      scrollIntoView: true,
    });
    return true;
  };
}

const SHAPE_BY_ID: Record<string, WrapShape> = Object.fromEntries(
  WRAP_SHAPES.map((s) => [s.id, s]),
);

export function getWrapCommand(id: string): Command | null {
  if (id === 'aozora.import.markdown' || id === 'aozora.import.rst') {
    const format = id === 'aozora.import.markdown' ? 'markdown' : 'rst';
    return (view) => {
      const { from, to } = view.state.selection.main;
      const selected = view.state.sliceDoc(from, to);
      const insert = importSelection(format, selected);
      if (insert === selected) return false;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from, head: from + insert.length },
        userEvent: 'input.paste',
      });
      return true;
    };
  }
  const shape = SHAPE_BY_ID[id];
  return shape ? wrapCommand(shape) : null;
}

export const aozoraWrapKeymap: KeyBinding[] = [
  {
    key: 'Mod-Alt-r',
    run: wrapCommand(SHAPE_BY_ID['aozora.wrap.ruby']!),
    preventDefault: true,
  },
  {
    key: 'Mod-Alt-Shift-r',
    run: wrapCommand(SHAPE_BY_ID['aozora.wrap.angleQuote']!),
    preventDefault: true,
  },
  {
    key: 'Mod-Alt-b',
    run: wrapCommand(SHAPE_BY_ID['aozora.wrap.bouten']!),
    preventDefault: true,
  },
];

function marked(style: string, text: string) {
  return `［＃${style}］${text}［＃${style}終わり］`;
}

export function importSelection(format: 'markdown' | 'rst', text: string) {
  const lines = text.split('\n');
  const output: string[] = [];
  const styles: string[] = [];
  let fence = '';
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (fence) {
      if (
        line.trim().startsWith(fence) &&
        !line.trim().replaceAll(fence[0], '')
      )
        fence = '';
      output.push(line);
      continue;
    }
    const opening = format === 'markdown' && /^ {0,3}(```+|~~~+)/.exec(line);
    if (opening) fence = opening[1];
    if (fence || /^(?: {4}|\t)|[`\\]/.test(line)) {
      output.push(line);
      continue;
    }
    const heading =
      format === 'markdown' && /^ {0,3}(#{1,3})[ \t]+(\S.*)$/.exec(line);
    let title = heading ? heading[2].replace(/[ \t]+#+[ \t]*$/, '') : line;
    let level = heading ? heading[1].length : 0;
    const underline = lines[index + 1] ?? '';
    if (
      format === 'rst' &&
      /^\S/.test(line) &&
      /^([=\-~^])\1+$/.test(underline) &&
      underline.length >= Array.from(line).length
    ) {
      if (!styles.includes(underline[0])) styles.push(underline[0]);
      level = styles.indexOf(underline[0]) + 1;
      if (level <= 3) index++;
    }
    title = title.replace(
      /(?<!\*)(\*\*?)([^\s*](?:[^*]*[^\s*])?)\1(?!\*)/g,
      (_, delimiter, content) =>
        marked(delimiter === '*' ? '斜体' : '太字', content),
    );
    const size = '大中小'[level - 1];
    output.push(size ? marked(`${size}見出し`, title) : title);
  }
  return output.join('\n');
}

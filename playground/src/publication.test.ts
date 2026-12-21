import { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { strFromU8, unzipSync } from 'fflate';
import { expect, it } from 'vitest';
import { aozoraPlaygroundAdapter } from './adapter';
import { getWrapCommand } from './editor/wrapCommands';
import * as controller from './editor-controller';

async function testDocument(): Promise<Document> {
  if (globalThis.document) return document;
  const environment = 'happy-dom';
  const { Window } = await import(environment);
  return new Window().document;
}

it('exports ruby and literal TeX controls without external resources', async () => {
  const doc = await testDocument();
  const file = controller.publication?.(
    'tex',
    doc,
    '<h1>空</h1><p><ruby>雨<rp>(</rp><rt>あめ</rt><rp>)</rp></ruby>' +
      '<br><b>\\input{file}% &amp; $ # _ ^ ~</b></p><img src="remote" alt="図">',
  );
  expect(file?.type).toBe('application/x-tex');
  const latex = await file.text();
  expect(latex).toContain('\\section*{空}');
  expect(latex).toContain('\\ruby{雨}{あめ}');
  expect(latex).toContain(
    '\\textbf{\\textbackslash{}input\\{file\\}\\% \\& \\$ \\# \\_ \\textasciicircum{} \\textasciitilde{}}',
  );
  expect(latex).toContain('図');
  expect(latex).not.toContain('remote');
});

it('packages a self-contained EPUB with a stored media type first', async () => {
  const doc = await testDocument();
  const file = controller.publication(
    'epub',
    doc,
    '<h1>A &amp; B</h1><p>雨<br><ruby>字<rt>じ</rt></ruby></p><img src="external" alt="図">',
  );
  expect(file.type).toBe('application/epub+zip');
  const bytes = new Uint8Array(await file.arrayBuffer());
  expect(bytes[8]).toBe(0);
  expect(strFromU8(bytes.slice(30, 58))).toBe('mimetypeapplication/epub+zip');
  const entries = unzipSync(bytes);
  const parse = (name: string) => {
    const parser = new doc.defaultView!.DOMParser();
    const xml = parser.parseFromString(
      strFromU8(entries[name]),
      'application/xml',
    );
    expect(xml.querySelector('parsererror')).toBeNull();
    return xml;
  };
  expect(
    parse('META-INF/container.xml')
      .querySelector('rootfile')
      ?.getAttribute('full-path'),
  ).toBe('package.opf');
  expect(
    parse('package.opf').querySelector('itemref')?.getAttribute('idref'),
  ).toBe('book');
  expect(parse('nav.xhtml').querySelector('a')?.textContent).toBe('A & B');
  const book = parse('book.xhtml');
  expect(book.querySelector('rt')?.textContent).toBe('じ');
  expect(book.querySelector('img')).toBeNull();
  expect(book.querySelector('body')?.textContent).toContain('図');
});

it('saves the source for local Pandoc without a ready renderer', async () => {
  const doc = await testDocument();
  const source = '雪《ゆき》';
  let saved = '';
  const link = doc.defaultView!.HTMLAnchorElement.prototype;
  const click = link.click;
  try {
    link.click = function () {
      saved = this.download;
    };
    expect(controller.exportDocument?.('txt', doc, source)).toBe(true);
  } finally {
    link.click = click;
  }
  expect(saved).toBe('aozora.txt');
  expect(await controller.publication('txt', doc, source).text()).toBe(source);
  expect(controller.exportDocument('epub', doc, source)).toBe(false);
  expect(controller.exportDocument('pdf', doc, source)).toBe(false);
});

it('explains how to convert the downloaded file with local Pandoc', () => {
  const section = aozoraPlaygroundAdapter.guide.sections.find(
    (item) => item.id === 'pandoc',
  );
  expect(section?.example).toBe(
    'aozora pandoc --to html aozora.txt > book.html',
  );
  expect(section?.body.en).toContain('locally');
  expect(section?.body.ja).toContain('端末');
});

it('offers supported exports and handles empty import selections', async () => {
  const commands = aozoraPlaygroundAdapter.commands;
  expect(commands.some((command) => command.id === 'aozora.export.pdf')).toBe(
    typeof globalThis.print === 'function',
  );
  const doc = await testDocument();
  if (!doc.defaultView?.print) {
    expect(controller.exportDocument('pdf', doc, '空', '<p>空</p>')).toBe(
      false,
    );
  }
  const state = EditorState.create({ doc: '本文' });
  const command = getWrapCommand('aozora.import.markdown');
  expect(command?.({ state } as EditorView)).toBe(true);
});

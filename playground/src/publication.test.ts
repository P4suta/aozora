import { expect, it } from 'vitest';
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

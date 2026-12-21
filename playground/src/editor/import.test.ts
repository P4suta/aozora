import { expect, it } from 'vitest';
import * as commands from './wrapCommands';

it('converts selected Markdown and reStructuredText into Aozora notation', () => {
  expect(
    commands.importSelection?.('markdown', '# 雪\n**雪**と*雨*\n## 空'),
  ).toBe(
    '［＃大見出し］雪［＃大見出し終わり］\n［＃太字］雪［＃太字終わり］と［＃斜体］雨［＃斜体終わり］\n［＃中見出し］空［＃中見出し終わり］',
  );
  expect(commands.importSelection('rst', '空\n===\n\n青\n---\n\n雲\n===')).toBe(
    '［＃大見出し］空［＃大見出し終わり］\n\n［＃中見出し］青［＃中見出し終わり］\n\n［＃大見出し］雲［＃大見出し終わり］',
  );
  const code = '~~~md\n# **markup**\n~~~\n    *literal*\n`**x**`';
  expect(commands.importSelection('markdown', code)).toBe(code);
  expect(commands.importSelection('markdown', '')).toBe('');
  expect(commands.importSelection('rst', '前文\n\n本文')).toBe('前文\n\n本文');
});

import { expect, it } from 'vitest';
import { aozoraPlaygroundAdapter } from '../adapter';
import { runPandoc } from './commands';
import { selectSession } from './menu';

it('rejects stale Pandoc commands when the worker stops', async () => {
  const environment = 'happy-dom';
  const doc =
    globalThis.document ?? new (await import(environment)).Window().document;
  const sessions = await import('./session');
  const worker = Object.assign(new EventTarget(), {
    postMessage() {},
    terminate() {},
  });
  const client = sessions.connect(worker, {} as WebAssembly.Module);
  const ids = () => aozoraPlaygroundAdapter.commands.map(({ id }) => id);
  try {
    selectSession(client);
    expect(ids()).toContain('aozora.pandoc.docx');
    worker.dispatchEvent(new Event('error'));
    expect(ids()).not.toContain('aozora.pandoc.docx');
    expect(ids()).toContain('aozora.pandoc.choose');
    expect(runPandoc(doc, 'docx', '本文')).toBe(false);
  } finally {
    selectSession();
  }
});

it('offers a local Pandoc file picker before any writers', () => {
  const commands = aozoraPlaygroundAdapter.commands.filter(({ id }) =>
    id.startsWith('aozora.pandoc.'),
  );
  expect(commands.map(({ id }) => id)).toEqual(['aozora.pandoc.choose']);
  expect(commands[0]?.label.en).toContain('pandoc.wasm');
  expect(commands[0]?.label.ja).toContain('pandoc.wasm');
});

it('ignores writer commands without a verified module', async () => {
  const environment = 'happy-dom';
  const doc =
    globalThis.document ?? new (await import(environment)).Window().document;
  expect(runPandoc(doc, 'docx', 'secret')).toBe(false);
  expect(runPandoc(doc, 'plain', 'secret')).toBe(false);
  expect(runPandoc(doc, 'pdf', 'secret')).toBe(false);
});

it('links the Pandoc guide to the verified release', () => {
  const guide = aozoraPlaygroundAdapter.guide.sections.find(
    (section) => section.id === 'pandoc-module',
  );
  expect(guide?.href).toBe('https://github.com/jgm/pandoc/releases/tag/3.15');
  for (const locale of ['ja', 'en'] as const) {
    expect(guide?.body[locale]).toContain('pandoc-3.15-wasm.zip');
    expect(guide?.body[locale]).toContain('pandoc.wasm');
  }
});

it('offers both the source download and the local Pandoc module', () => {
  const ids = aozoraPlaygroundAdapter.commands.map(({ id }) => id);
  expect(ids).toContain('aozora.export.txt');
  expect(
    aozoraPlaygroundAdapter.commands.filter(
      ({ label }) => label.en === 'Save source for Pandoc',
    ),
  ).toHaveLength(1);
  expect(ids).toContain('aozora.pandoc.choose');
  expect(ids.includes('aozora.export.pdf')).toBe(
    typeof globalThis.print === 'function',
  );
});

it('replaces external images before invoking Pandoc', async () => {
  const environment = 'happy-dom';
  const doc =
    globalThis.document ?? new (await import(environment)).Window().document;
  const commands = await import('./commands');
  const html =
    '<p class="source">本文<img src="https://example.org/test.png" alt="挿絵"><a href="external">注</a></p>';
  expect(commands.writerInput?.(doc, html)).toBe('<p>本文挿絵注</p>');
});

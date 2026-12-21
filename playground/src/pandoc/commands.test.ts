import { expect, it } from 'vitest';
import { aozoraPlaygroundAdapter } from '../adapter';
import { runPandoc } from './commands';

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

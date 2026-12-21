import { expect, it } from 'vitest';
import { aozoraPlaygroundAdapter } from '../adapter';

it('offers a local Pandoc file picker before any writers', () => {
  const commands = aozoraPlaygroundAdapter.commands.filter(({ id }) =>
    id.startsWith('aozora.pandoc.'),
  );
  expect(commands.map(({ id }) => id)).toEqual(['aozora.pandoc.choose']);
  expect(commands[0]?.label.en).toContain('pandoc.wasm');
  expect(commands[0]?.label.ja).toContain('pandoc.wasm');
});

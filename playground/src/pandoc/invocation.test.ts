import { expect, it } from 'vitest';
import { writerFiles } from './invocation';

it('isolates each Pandoc writer in memory', () => {
  const first = writerFiles('<p>日本語</p>');
  expect(Array.from(first.keys())).toEqual([
    'stdin',
    'stdout',
    'stderr',
    'warnings',
    'book',
  ]);
  expect(new TextDecoder().decode(first.get('stdin')?.data)).toBe(
    '<p>日本語</p>',
  );
  const second = writerFiles('B');
  expect(first.get('book')).not.toBe(second.get('book'));
  expect(first.get('stdin')?.readonly).toBe(true);
});

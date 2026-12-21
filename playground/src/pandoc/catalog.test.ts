import { expect, it } from 'vitest';
import { pandocCommands, writers } from './catalog';
import { availableWriters } from './menu';

it('keeps the Pandoc picker available without loading writers', () => {
  expect(availableWriters()).toEqual(pandocCommands(false));
});

it('offers only local document writers after verification', () => {
  expect(pandocCommands(false).map(({ id }) => id)).toEqual([
    'aozora.pandoc.choose',
  ]);
  const allowed = pandocCommands(true).map(({ id }) => id);
  expect(allowed.length).toBeGreaterThan(50);
  expect(allowed).toContain('aozora.pandoc.docx');
  expect(allowed).not.toContain('aozora.pandoc.pdf');
  expect(allowed).not.toContain('aozora.pandoc.bibtex');
  expect(writers.get('gfm')).toBe('md');
});

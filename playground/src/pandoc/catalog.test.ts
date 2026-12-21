import { expect, it } from 'vitest';

it('offers only local document writers after verification', async () => {
  const catalog = await import('./catalog').catch(() => undefined);
  expect(catalog?.pandocCommands(false).map(({ id }) => id)).toEqual([
    'aozora.pandoc.choose',
  ]);
  const allowed = catalog?.pandocCommands(true).map(({ id }) => id);
  expect(allowed?.length).toBeGreaterThan(50);
  expect(allowed).toContain('aozora.pandoc.docx');
  expect(allowed).not.toContain('aozora.pandoc.pdf');
  expect(allowed).not.toContain('aozora.pandoc.bibtex');
  expect(catalog?.writers.get('gfm')).toBe('md');
});

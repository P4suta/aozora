import { zipSync } from 'fflate';
import { expect, it } from 'vitest';
import * as samples from './samples';

it('rejects a truncated ZIP before opening an intact copy', async () => {
  const text = Uint8Array.of(0x82, 0xa0);
  const bytes = zipSync({ 'work.txt': text });
  const incomplete = new File([bytes.slice(0, -1)], 'work.zip');
  const original = new File([bytes.slice()], 'work.zip');
  const opened = await samples.readWork(incomplete).catch(() => null);
  expect(opened).toBeNull();
  expect(await samples.readWork(original)).toBe('あ');
});

it('only loads the bundled archive for the official link', async () => {
  const url =
    'https://www.aozora.gr.jp/cards/000363/files/56656_ruby_74439.zip';
  const titleAndHeadings = atob(
    'jd+CxpSxCoFtgZSCVo6aibqCsIFuiOqBbYGUgXWI6oF2gs2Shoypj2+CtYFuCoFtgZSCVo6aibqCsIFuk/GBbYGUgXWT8YF2gs2Shoypj2+CtYFu',
  );
  const text = Uint8Array.from(titleAndHeadings, (c) => c.charCodeAt(0));
  const loads: RequestInit[] = [];
  const get = async (asset: URL, options: RequestInit) => {
    expect(asset.href).not.toBe(url);
    loads.push(options);
    return new Response(new Uint8Array(zipSync({ 'book.txt': text })));
  };
  const chapter = await samples.readWork?.(url, true, get);
  expect(chapter?.startsWith('罪と罰')).toBe(true);
  expect(chapter).toContain('［＃７字下げ］一［＃「一」は中見出し］');
  expect(chapter).not.toContain('［＃７字下げ］二［＃「二」は中見出し］');
  await expect(samples.readWork(`${url}?other`, false, get)).rejects.toThrow();
  expect(loads).toEqual([
    {
      credentials: 'omit',
      mode: 'same-origin',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    },
  ]);
});

it('reads one bounded Shift_JIS text from a ZIP archive', async () => {
  const text = Uint8Array.of(0x82, 0xa0);
  const archive = zipSync({ 'book.txt': text, 'image.png': text });
  expect(await samples.decodeWork?.(archive)).toBe('あ');
  const ambiguous = zipSync({ 'a.txt': text, 'b.txt': text });
  const malformed = zipSync({ 'a.txt': Uint8Array.of(0x82) });
  const large = zipSync({ 'a.txt': new Uint8Array(2_097_153).fill(65) });
  for (const invalid of [text, ambiguous, malformed, large]) {
    await expect(samples.decodeWork(invalid)).rejects.toThrow();
  }
});

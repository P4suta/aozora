import { zipSync } from 'fflate';
import { expect, it } from 'vitest';
import * as samples from './samples';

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

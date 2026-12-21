import { expect, it } from 'vitest';

it('rejects altered Pandoc modules before compilation', async () => {
  const loader = await import('./verified').catch(() => undefined);
  const tooSmall = new File(['fake'], 'pandoc.wasm');
  expect(await loader?.verifyPandoc(tooSmall)).toBeNull();
  const altered = new File([new Uint8Array(64_267_606)], 'pandoc.wasm');
  expect(await loader?.verifyPandoc(altered)).toBeNull();
});

import { expect, it } from 'vitest';
import { verifyPandoc } from './verified';

it('rejects altered Pandoc modules before compilation', async () => {
  const tooSmall = new File(['fake'], 'pandoc.wasm');
  expect(await verifyPandoc(tooSmall)).toBeNull();
  const altered = new File([new Uint8Array(64_267_606)], 'pandoc.wasm');
  expect(await verifyPandoc(altered)).toBeNull();
});

it('rejects incorrect file sizes before reading any bytes', async () => {
  class Unreadable extends File {
    override async arrayBuffer(): Promise<ArrayBuffer> {
      throw new Error('Unexpected file read');
    }
  }
  expect(await verifyPandoc(new Unreadable([], 'pandoc.wasm'))).toBeNull();
});

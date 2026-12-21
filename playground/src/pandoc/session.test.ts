import { expect, it } from 'vitest';

it('prevents simultaneous Pandoc exports and cancels pending output', async () => {
  const session = await import('./session').catch(() => undefined);
  let count = 0;
  let stopped = false;
  const worker = Object.assign(new EventTarget(), {
    postMessage() {
      count += 1;
    },
    terminate() {
      stopped = true;
    },
  });
  const client = session?.connect(worker, {} as WebAssembly.Module);
  expect(client?.busy()).toBe(false);
  const request = client!.write('docx', '本文');
  expect(client?.busy()).toBe(true);
  await expect(client!.write('odt', 'B')).rejects.toThrow();
  expect(count).toBe(1);
  worker.dispatchEvent(new MessageEvent('message', { data: new Blob(['ok']) }));
  expect(await (await request).text()).toBe('ok');
  expect(client?.busy()).toBe(false);
  await expect(client!.write('pdf', 'C')).rejects.toThrow();
  const pending = client!.write('rst', 'D');
  client?.close();
  expect(stopped).toBe(true);
  await expect(pending).rejects.toThrow();
});

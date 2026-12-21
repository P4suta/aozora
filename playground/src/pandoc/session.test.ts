import { expect, it } from 'vitest';
import { selectSession, session } from './menu';
import { connect } from './session';

it('releases the failed Pandoc session without clearing its replacement', () => {
  const worker = () =>
    Object.assign(new EventTarget(), { postMessage() {}, terminate() {} });
  const first = worker();
  const second = worker();
  const replacement = connect(second, {} as WebAssembly.Module);
  try {
    selectSession(connect(first, {} as WebAssembly.Module));
    selectSession(replacement);
    first.dispatchEvent(new Event('error'));
    expect(session).toBe(replacement);
    second.dispatchEvent(new Event('messageerror'));
    expect(session).toBeUndefined();
  } finally {
    selectSession();
  }
});

it('prevents simultaneous Pandoc exports and cancels pending output', async () => {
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
  const client = connect(worker, {} as WebAssembly.Module);
  expect(client.busy()).toBe(false);
  const request = client.write('docx', '本文');
  expect(client.busy()).toBe(true);
  await expect(client.write('odt', 'B')).rejects.toThrow();
  expect(count).toBe(1);
  worker.dispatchEvent(new MessageEvent('message', { data: new Blob(['ok']) }));
  expect(await (await request).text()).toBe('ok');
  expect(client.busy()).toBe(false);
  await expect(client.write('pdf', 'C')).rejects.toThrow();
  const pending = client.write('rst', 'D');
  client.close();
  expect(stopped).toBe(true);
  await expect(pending).rejects.toThrow();
});

import { pandocCommands, writers } from './catalog';
import { releaseSession } from './menu';

export interface WriterRequest {
  module: WebAssembly.Module;
  html: string;
  writer: string;
}
interface Channel extends EventTarget {
  postMessage(data: WriterRequest): void;
  terminate(): void;
}
export function connect(worker: Channel, module: WebAssembly.Module) {
  let complete: ((file?: Blob) => void) | undefined;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    releaseSession(client);
    worker.terminate();
    complete?.();
  };
  worker.addEventListener('message', (event) => {
    const payload = (event as MessageEvent).data;
    complete?.(payload instanceof Blob ? payload : undefined);
  });
  worker.addEventListener('error', close);
  worker.addEventListener('messageerror', close);
  const client = {
    commands: () => pandocCommands(true),
    extension: (name: string) => writers.get(name),
    busy: () => Boolean(complete),
    closed: () => closed,
    close,
    write(writer: string, html: string) {
      return new Promise<Blob>((resolve, reject) => {
        if (complete || closed || !writers.has(writer))
          throw new Error('Invalid Pandoc request');
        const timeout = setTimeout(close, 60_000);
        complete = (file) => {
          clearTimeout(timeout);
          complete = undefined;
          if (file) resolve(file);
          else reject(new Error('Could not export the document'));
        };
        try {
          worker.postMessage({ module, writer, html });
        } catch {
          close();
        }
      });
    },
  };
  return client;
}

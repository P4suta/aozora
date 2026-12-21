import { runWriter } from './invocation';
import type { WriterRequest } from './session';

self.onmessage = async ({ data }: MessageEvent<WriterRequest>) => {
  try {
    self.postMessage(await runWriter(data.module, data.html, data.writer));
  } catch {
    self.postMessage(null);
  }
};

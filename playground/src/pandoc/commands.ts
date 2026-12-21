import { ToastQueue } from '@react-spectrum/s2/Toast';
import { exportPage } from '../printable';
import { pandocCommands, writers } from './catalog';
import { connect } from './session';
import { verifyPandoc } from './verified';

let session: ReturnType<typeof connect> | undefined;
let checking = false;

export function writerInput(doc: Document, html: string) {
  const page = doc.createElement('div');
  page.append(exportPage(doc, html));
  return page.innerHTML;
}

export function availableWriters() {
  return pandocCommands(Boolean(session && !session.closed()));
}
export function runPandoc(doc: Document, name: string, html?: string) {
  const ja = doc.documentElement.lang === 'ja';
  if (name === 'choose') {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept = '.wasm';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || checking) return;
      checking = true;
      try {
        const module = await verifyPandoc(file);
        if (!module) throw new Error('Unsupported module');
        const worker = new Worker(
          new URL('./writer.worker.ts', import.meta.url),
          { type: 'module' },
        );
        session?.close();
        session = connect(worker, module);
        ToastQueue.positive(
          ja
            ? 'コマンドで Pandoc の保存形式を選べます。'
            : 'Choose a Pandoc writer in the command palette.',
        );
      } catch {
        ToastQueue.negative(
          ja
            ? '公式の Pandoc 3.15 の pandoc.wasm を選んでください。'
            : 'Choose pandoc.wasm from the official Pandoc 3.15 release.',
        );
      } finally {
        checking = false;
      }
    };
    input.click();
    return true;
  }
  if (name === 'unload') {
    session?.close();
    session = undefined;
    return true;
  }
  const extension = writers.get(name);
  if (!session || !extension || html === undefined) return false;
  session
    .write(name, writerInput(doc, html))
    .then((file) => {
      const link = doc.createElement('a');
      link.download = `aozora.${extension}`;
      link.href = URL.createObjectURL(file);
      try {
        link.click();
      } finally {
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
    })
    .catch(() =>
      ToastQueue.negative(
        ja
          ? 'Pandoc で保存できませんでした。'
          : 'Pandoc could not save the document.',
      ),
    );
  return true;
}

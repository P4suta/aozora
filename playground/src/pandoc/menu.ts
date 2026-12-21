import type { connect } from './session';

export const picker = {
  id: 'aozora.pandoc.choose',
  label: {
    en: 'Load Pandoc 3.15 (pandoc.wasm)',
    ja: 'Pandoc 3.15（pandoc.wasm）を読み込む',
  },
};

export let session: ReturnType<typeof connect> | undefined;

export function selectSession(next?: ReturnType<typeof connect>) {
  session?.close();
  session = next;
}

export function releaseSession(stopped: ReturnType<typeof connect>) {
  if (session === stopped) session = undefined;
}

export function availableWriters() {
  return session && !session.closed() ? session.commands() : [picker];
}

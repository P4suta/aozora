import type { EditorController } from './types';

const REQUEST = 'playground:collaborate';
const CONNECT_TIMEOUT = 30_000;
const CLOSED_CHECK = 1_000;

export function guestPort(
  event: Pick<MessageEvent, 'origin' | 'source' | 'data' | 'ports'>,
  peer: Window,
  origin: string,
): MessagePort | undefined {
  if (
    event.origin !== origin ||
    event.source !== peer ||
    event.data !== REQUEST ||
    event.ports.length !== 1
  )
    return;
  return event.ports[0];
}

export async function connectWindows(
  editor: EditorController,
  role: 'host' | 'guest',
  peer: Window | null,
  session: AbortController,
) {
  if (!peer || peer.closed || !editor.collaborate) throw new Error('No peer');
  const { signal } = session;
  const stop = () => session.abort();
  const timeout = window.setTimeout(
    () => session.abort('timeout'),
    CONNECT_TIMEOUT,
  );
  const watch = window.setInterval(() => {
    if (peer.closed) stop();
  }, CLOSED_CHECK);
  window.addEventListener('pagehide', stop, { signal });
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timeout);
      clearInterval(watch);
    },
    { once: true },
  );
  const port = await new Promise<MessagePort>((resolve, reject) => {
    if (role === 'guest') {
      const { port1, port2 } = new MessageChannel();
      peer.postMessage(REQUEST, location.origin, [port2]);
      resolve(port1);
      return;
    }
    const receive = (event: MessageEvent) => {
      const port = guestPort(event, peer, location.origin);
      if (!port) return;
      window.removeEventListener('message', receive);
      resolve(port);
    };
    window.addEventListener('message', receive, { signal });
    signal.addEventListener('abort', () => reject(signal.reason), {
      once: true,
    });
  });
  signal.addEventListener(
    'abort',
    () => {
      port.postMessage(null);
      port.close();
    },
    { once: true },
  );
  port.addEventListener('message', ({ data }) => {
    if (data === null) stop();
  });
  await editor.collaborate(port, role, signal);
  clearTimeout(timeout);
}

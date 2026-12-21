import { expect, it } from 'vitest';

import { guestPort } from './windowSession';

it('accepts a collaboration port only from the opened window', () => {
  const peer = {} as Window;
  const origin = 'https://example.test';
  const { port1, port2 } = new MessageChannel();
  const request = {
    data: 'playground:collaborate',
    origin,
    ports: [port1],
    source: peer,
  };
  const accept = (changes: Partial<MessageEvent>) =>
    guestPort({ ...request, ...changes }, peer, origin);
  try {
    expect(accept({})).toBe(port1);
    expect(accept({ origin: 'https://other.test' })).toBeUndefined();
    expect(accept({ source: {} as Window })).toBeUndefined();
    expect(accept({ data: 'other' })).toBeUndefined();
    expect(accept({ ports: [] })).toBeUndefined();
    expect(accept({ ports: [port1, port2] })).toBeUndefined();
  } finally {
    port1.close();
    port2.close();
  }
});

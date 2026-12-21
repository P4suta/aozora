import { expect, it } from 'vitest';
import * as storage from './storage';

it('recovers all documents per product without IndexedDB', async () => {
  const local = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key),
      setItem: (key: string, value: string) => items.set(key, value),
    },
  });
  try {
    const drafts = { active: 1, texts: ['local', 'edited'] };
    expect(await storage.saveDocuments?.('first', drafts)).toBe(true);
    expect(await storage.loadDocuments('first')).toMatchObject(drafts);
    expect(await storage.loadDocuments('second')).toBeNull();
    items.clear();
    expect(await storage.loadDocuments('first')).toBeNull();
  } finally {
    if (local) Object.defineProperty(globalThis, 'localStorage', local);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

it('preserves drafts and edits made before storage opens', () => {
  const saved = { active: 1, texts: ['local', 'second'] };
  const startup = { active: 0, texts: ['shared'] };
  const edited = { active: 1, texts: ['edited', 'latest'] };
  expect(storage.restoreDocuments?.(saved, startup, edited)).toEqual({
    active: 3,
    texts: ['local', 'second', 'edited', 'latest'],
  });
  expect(storage.restoreDocuments(saved, startup, startup)).toBe(saved);
  expect(storage.openDocument(saved, 'local')).toEqual({ ...saved, active: 0 });
  const blank = storage.openDocument(saved, '');
  expect(storage.openDocument(blank, '').texts).toHaveLength(4);
  expect(storage.editDocument(saved, 'changed').texts).toEqual([
    'local',
    'changed',
  ]);
  expect(saved.texts).toEqual(['local', 'second']);
});

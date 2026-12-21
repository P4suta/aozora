import { expect, it } from 'vitest';
import * as storage from './storage';

it('keeps editing available when the browser blocks history', () => {
  const access = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get() {
      throw new Error('Storage is blocked');
    },
  });
  try {
    const session = storage.editorHistory('aozora', 0);
    expect(() => session.save({ doc: 'draft' })).not.toThrow();
    expect(session.read('draft')).toBeNull();
  } finally {
    if (access) Object.defineProperty(globalThis, 'sessionStorage', access);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

it('isolates undo history by product, document and source', () => {
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'sessionStorage',
  );
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key),
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key),
    },
  });
  try {
    const entry = { doc: 'draft', history: { done: [], undone: [] } };
    const session = storage.editorHistory?.('aozora', 0);
    session?.save(entry);
    expect(session?.read('draft')).toEqual(entry);
    expect(session.read('different')).toBeNull();
    expect(storage.editorHistory('aozora', 1).read('draft')).toBeNull();
    expect(storage.editorHistory('other', 0).read('draft')).toBeNull();
    for (const key of items.keys()) items.set(key, '{');
    expect(session.read('draft')).toBeNull();
    session.save(entry);
    session.save({ ...entry, doc: 'x'.repeat(2_000_000) });
    expect(session.read('draft')).toBeNull();
  } finally {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

it('opens shared links without replacing saved text', () => {
  const saved = { active: 0, texts: ['local draft'] };
  const opened = storage.initialDocuments?.(saved, 'shared', 'sample');
  expect(opened).toEqual({ active: 1, texts: ['local draft', 'shared'] });
  expect(storage.initialDocuments(opened, 'shared', 'sample')).toEqual(opened);
  expect(storage.initialDocuments(saved, null, 'sample')).toBe(saved);
  expect(storage.initialDocuments(null, '', 'sample').texts).toEqual(['']);
});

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

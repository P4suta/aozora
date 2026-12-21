import { expect, it } from 'vitest';
import * as storage from './storage';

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

import { describe, expect, it } from 'vitest';

import { formatMessage, message, messageKeys } from './catalog';
import type { Locale } from './types';

const locales = ['ja', 'en'] as const satisfies readonly Locale[];
const placeholderPattern = /\{(\w+)\}/g;

function placeholders(value: string): string[] {
  return [...value.matchAll(placeholderPattern)]
    .map((match) => match[1])
    .sort();
}

it('announces that collaboration opens another window', () => {
  expect(message('en', 'coedit')).toBe('Co-edit in a new window');
  expect(message('ja', 'coedit')).toBe('別ウィンドウで共同編集');
});

it('explains where the guest document is saved', () => {
  expect(message('en', 'guestEditing')).toBe(
    'Only the host window saves edits.',
  );
  expect(message('ja', 'guestEditing')).toBe(
    '共同編集を開始したウィンドウだけが編集内容を保存します。',
  );
});

it('labels each document tab in both languages', () => {
  expect(message('en', 'newDocument')).toBe('New document');
  expect(message('ja', 'newDocument')).toBe('新規文書');
  expect(formatMessage('ja', 'document', { number: 2 })).toBe('文書 2');
  expect(formatMessage('en', 'document', { number: 2 })).toBe('Document 2');
});

describe('message catalog', () => {
  it.each(locales)(
    'contains a non-empty %s translation for every message',
    (locale) => {
      for (const key of messageKeys) {
        expect(message(locale, key).trim(), key).not.toBe('');
      }
    },
  );

  it('keeps interpolation placeholders aligned across locales', () => {
    for (const key of messageKeys) {
      expect(placeholders(message('en', key)), key).toEqual(
        placeholders(message('ja', key)),
      );
    }
  });
});

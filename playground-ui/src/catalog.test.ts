import { describe, expect, it } from 'vitest';

import { formatMessage, message, messageKeys } from './catalog';
import type { Locale } from './types';

const locales = ['ja', 'en'] as const satisfies readonly Locale[];
const placeholderPattern = /\{(\w+)\}/g;

it('identifies keyboard shortcuts separately from command names', () => {
  expect(message('ja', 'shortcut')).toBe('ショートカット');
  expect(message('en', 'shortcut')).toBe('Shortcut');
});

it('announces the new tab before a manual ZIP download', () => {
  expect(message('en', 'archiveDownload')).toBe(
    'Download ZIP (opens a new tab)',
  );
  expect(message('ja', 'archiveDownload')).toContain('新しいタブ');
});

it('labels the touch toolbar toggle', () => {
  expect(message('en', 'hideTools')).toBe('Hide tools');
  expect(message('ja', 'hideTools')).toBe('ツールを隠す');
  expect(message('en', 'showTools')).toBe('Show tools');
  expect(message('ja', 'showTools')).toBe('ツールを表示');
});

it('labels spoken preview actions and discloses local speech', () => {
  expect(message('en', 'readAloud')).toBe('Read aloud');
  expect(message('ja', 'stopReading')).toBe('読み上げを停止');
  expect(message('en', 'speechHelp')).toContain('on-device Japanese voice');
  expect(message('ja', 'speechHelp')).toContain('端末');
});

it('labels archive choices and explains the download limit', () => {
  expect(message('en', 'importWork')).toBe('Open Aozora ZIP');
  expect(message('ja', 'importWork')).toBe('青空文庫の ZIP を開く');
  expect(message('en', 'archiveHelp')).toContain('2 MiB');
  expect(message('ja', 'archiveHelp')).toContain('2 MiB');
});

function placeholders(value: string): string[] {
  return [...value.matchAll(placeholderPattern)]
    .map((match) => match[1])
    .sort();
}

it('distinguishes ending collaboration from stopping speech', () => {
  for (const locale of locales) {
    const end = message(locale, 'endCollaboration');
    const stop = message(locale, 'stopReading');
    expect(end).toBeTruthy();
    expect(stop).toBeTruthy();
    expect(end).not.toBe(stop);
  }
});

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

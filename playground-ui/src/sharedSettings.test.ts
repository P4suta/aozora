import { expect, it } from 'vitest';
import * as storage from './storage';

const { loadPreferences, loadSettingValues } = storage;

it('keeps the reading style across reloads', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key),
      setItem: (key: string, value: string) => items.set(key, value),
    },
  });
  try {
    const defaults = loadPreferences();
    expect(defaults.webPreview).toBe(false);
    storage.savePreferences({ ...defaults, webPreview: true });
    expect(loadPreferences().webPreview).toBe(true);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

const label = { ja: '外字', en: 'Gaiji' };
const settings = [
  {
    id: 'gaijiInlayHints',
    shareKey: 'inlay',
    label,
    description: label,
    defaultValue: true,
  },
];

it('shares only supported flags from the current editor', () => {
  const values = { gaijiInlayHints: false, privateOption: true };
  expect(storage.sharedEditorFlags?.('vertical', settings, values)).toEqual({
    vertical: true,
    inlay: false,
  });
});

it('reads only supported editor flags from the shared URL', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location');
  const value = new URL('https://example.test/?vertical=1&inlay=0&other=1');
  Object.defineProperty(globalThis, 'location', { configurable: true, value });
  try {
    expect(loadPreferences().writingDirection).toBe('vertical');
    expect(loadSettingValues('fake', settings)).toEqual({
      gaijiInlayHints: false,
    });
    value.hash = 'vertical=0&inlay=1';
    expect(loadPreferences().writingDirection).toBe('horizontal');
    expect(loadSettingValues('fake', settings)).toEqual({
      gaijiInlayHints: true,
    });
    value.hash = 'inlay=no';
    expect(loadSettingValues('fake', settings)).toEqual({
      gaijiInlayHints: true,
    });
  } finally {
    if (original) Object.defineProperty(globalThis, 'location', original);
    else Reflect.deleteProperty(globalThis, 'location');
  }
});

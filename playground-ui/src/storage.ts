import type {
  ColorSchemePreference,
  LayoutMode,
  Locale,
  PlaygroundSetting,
  WritingDirection,
} from './types';

const PREFERENCES_KEY = 'aozora-playground:preferences:v2';
const MIGRATION_KEY = 'aozora-playground:migrated:v2';
const DRAFT_PREFIX = 'aozora-playground:draft:v1:';
const SETTINGS_PREFIX = 'aozora-playground:settings:v1:';
const MAX_HISTORY_CHARS = 1_000_000;

export function editorHistory(productId: string, slot: number) {
  const key = `aozora-playground:history:v1:${productId}:${slot}`;
  return {
    read(source: string): unknown {
      try {
        const data = globalThis.sessionStorage.getItem(key);
        if (!data || data.length > MAX_HISTORY_CHARS) return null;
        const snapshot: unknown = JSON.parse(data);
        return snapshot &&
          typeof snapshot === 'object' &&
          'doc' in snapshot &&
          snapshot.doc === source
          ? snapshot
          : null;
      } catch {
        return null;
      }
    },
    save(snapshot: unknown) {
      try {
        const data = JSON.stringify(snapshot);
        globalThis.sessionStorage.removeItem(key);
        if (data.length <= MAX_HISTORY_CHARS) {
          globalThis.sessionStorage.setItem(key, data);
        }
      } catch {}
    },
  };
}

export interface UserPreferences {
  colorScheme: ColorSchemePreference;
  locale: Locale;
  layout: LayoutMode;
  writingDirection: WritingDirection;
  webPreview: boolean;
  outlineOpen: boolean;
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    storage()?.setItem(key, value);
    return storage() !== null;
  } catch {
    return false;
  }
}

function isLocale(value: unknown): value is Locale {
  return value === 'ja' || value === 'en';
}

function isColorScheme(value: unknown): value is ColorSchemePreference {
  return value === 'auto' || value === 'light' || value === 'dark';
}

function isLayout(value: unknown): value is LayoutMode {
  return value === 'editor' || value === 'split' || value === 'preview';
}

function isDirection(value: unknown): value is WritingDirection {
  return value === 'horizontal' || value === 'vertical';
}

function navigatorLocale(): Locale {
  return (globalThis.navigator?.language ?? 'ja').toLowerCase().startsWith('en')
    ? 'en'
    : 'ja';
}

function queryLocale(): Locale | null {
  try {
    const value = new URL(globalThis.location.href).searchParams.get('lang');
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

function sharedFlag(key: string): boolean | undefined {
  const href = globalThis.location?.href;
  if (!href) return undefined;
  const url = new URL(href);
  const flags = new URLSearchParams(url.hash.slice(1));
  const value = flags.get(key) ?? url.searchParams.get(key);
  if (value === '0') return false;
  if (value === '1') return true;
  return undefined;
}

export function defaultPreferences(): UserPreferences {
  return {
    colorScheme: 'auto',
    locale: navigatorLocale(),
    layout: 'split',
    writingDirection: 'horizontal',
    webPreview: false,
    outlineOpen: false,
  };
}

function readLegacyPreferences(): Partial<UserPreferences> {
  const migrated: Partial<UserPreferences> = {};

  const colorScheme =
    read('aozora-md-playground:color-scheme') ??
    read('aozora-playground:theme');
  if (isColorScheme(colorScheme)) migrated.colorScheme = colorScheme;

  const locale = read('aozora-playground:locale');
  if (isLocale(locale)) migrated.locale = locale;

  const direction = read('aozora-md-playground:theme-mode');
  if (isDirection(direction)) migrated.writingDirection = direction;

  const layout = read('aozora-playground:layout');
  if (isLayout(layout)) migrated.layout = layout;

  return migrated;
}

export function loadPreferences(): UserPreferences {
  const defaults = defaultPreferences();
  const storedPreferences = read(PREFERENCES_KEY);
  let parsed: Partial<UserPreferences> = {};
  try {
    parsed = JSON.parse(storedPreferences ?? '{}') as Partial<UserPreferences>;
  } catch {
    parsed = {};
  }
  const migrationPending =
    storedPreferences === null || read(MIGRATION_KEY) === null;
  const legacy = migrationPending ? readLegacyPreferences() : {};
  const combined = { ...defaults, ...legacy, ...parsed };
  const preferences = {
    colorScheme: isColorScheme(combined.colorScheme)
      ? combined.colorScheme
      : defaults.colorScheme,
    locale:
      queryLocale() ??
      (isLocale(combined.locale) ? combined.locale : defaults.locale),
    layout: isLayout(combined.layout) ? combined.layout : defaults.layout,
    webPreview: combined.webPreview === true,
    writingDirection: isDirection(combined.writingDirection)
      ? combined.writingDirection
      : defaults.writingDirection,
    outlineOpen:
      typeof combined.outlineOpen === 'boolean'
        ? combined.outlineOpen
        : defaults.outlineOpen,
  };
  if (migrationPending && write(PREFERENCES_KEY, JSON.stringify(preferences))) {
    write(MIGRATION_KEY, '1');
  }
  const vertical = sharedFlag('vertical');
  if (vertical !== undefined) {
    preferences.writingDirection = vertical ? 'vertical' : 'horizontal';
  }
  return preferences;
}

export function savePreferences(preferences: UserPreferences): boolean {
  return write(PREFERENCES_KEY, JSON.stringify(preferences));
}

export function loadDraft(productId: string): string | null {
  const current = read(`${DRAFT_PREFIX}${productId}`);
  if (current !== null) return current;
  if (productId === 'aozora') {
    return read('aozora-playground:source:v1');
  }
  return null;
}

export function saveDraft(productId: string, source: string): boolean {
  return write(`${DRAFT_PREFIX}${productId}`, source);
}

export interface Documents {
  readonly active: number;
  readonly texts: readonly string[];
}

interface Snapshot extends Documents {
  readonly savedAt: number;
}

function snapshot(value: unknown): Snapshot | null {
  if (!value || typeof value !== 'object') return null;
  const { active, texts, savedAt } = value as Snapshot;
  return Array.isArray(texts) &&
    texts.every((text) => typeof text === 'string') &&
    Number.isInteger(active) &&
    active >= 0 &&
    active < texts.length &&
    Number.isFinite(savedAt)
    ? { active, texts, savedAt }
    : null;
}

const DOCUMENTS_PREFIX = 'aozora-playground:documents:';

function transact(product: string, data?: Snapshot): Promise<Snapshot | null> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('aozora-playground', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('documents');
    open.onerror = () => reject(open.error);
    let blocked = false;
    open.onblocked = () => {
      blocked = true;
      reject(new Error('Database blocked'));
    };
    open.onsuccess = () => {
      const db = open.result;
      try {
        if (blocked) return;
        const tx = db.transaction('documents', data ? 'readwrite' : 'readonly');
        const store = tx.objectStore('documents');
        const request = data ? store.put(data, product) : store.get(product);
        tx.oncomplete = () => resolve(data ?? snapshot(request.result));
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export async function loadDocuments(
  product: string,
): Promise<Documents | null> {
  const stored = await transact(product).catch(() => null);
  try {
    const local = snapshot(JSON.parse(read(DOCUMENTS_PREFIX + product) ?? ''));
    if (local && (!stored || local.savedAt > stored.savedAt)) return local;
  } catch {}
  return stored;
}

export function backupDocuments(
  product: string,
  documents: Documents,
): boolean {
  const data = JSON.stringify({ ...documents, savedAt: Date.now() });
  return write(DOCUMENTS_PREFIX + product, data);
}

export async function saveDocuments(
  product: string,
  documents: Documents,
): Promise<boolean> {
  try {
    await transact(product, { ...documents, savedAt: Date.now() });
    return true;
  } catch {
    return backupDocuments(product, documents);
  }
}

export function openDocument(current: Documents, text: string): Documents {
  const found = text ? current.texts.indexOf(text) : -1;
  if (found >= 0) return { ...current, active: found };
  return { active: current.texts.length, texts: [...current.texts, text] };
}

export function initialDocuments(
  saved: Documents | null,
  shared: string | null,
  sample: string,
): Documents {
  if (!saved) return { active: 0, texts: [shared ?? sample] };
  if (shared === null || saved.texts[saved.active] === shared) return saved;
  return openDocument(saved, shared);
}

export function editDocument(current: Documents, text: string): Documents {
  const texts = [...current.texts];
  texts[current.active] = text;
  return { ...current, texts };
}

export function restoreDocuments(
  saved: Documents,
  initial: Documents,
  current: Documents,
): Documents {
  if (current === initial) return saved;
  return {
    active: saved.texts.length + current.active,
    texts: [...saved.texts, ...current.texts],
  };
}

export function loadSettingValues(
  productId: string,
  settings: readonly PlaygroundSetting[],
): Record<string, boolean> {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(
      read(`${SETTINGS_PREFIX}${productId}`) ?? '{}',
    );
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      stored = parsed as Record<string, unknown>;
    }
  } catch {
    stored = {};
  }
  const values: Record<string, boolean> = {};
  for (const setting of settings) {
    const shared = setting.shareKey && sharedFlag(setting.shareKey);
    const storedValue = shared ?? stored[setting.id];
    values[setting.id] =
      typeof storedValue === 'boolean' ? storedValue : setting.defaultValue;
  }
  return values;
}

export function sharedEditorFlags(
  direction: WritingDirection,
  settings: readonly PlaygroundSetting[],
  values: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  const flags: Record<string, boolean> = { vertical: direction === 'vertical' };
  for (const { id, shareKey, defaultValue } of settings) {
    if (shareKey) flags[shareKey] = values[id] ?? defaultValue;
  }
  return flags;
}

export function saveSettingValues(
  productId: string,
  values: Readonly<Record<string, boolean>>,
): boolean {
  return write(`${SETTINGS_PREFIX}${productId}`, JSON.stringify(values));
}

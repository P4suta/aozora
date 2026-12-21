import {
  ActionButton,
  Text as ActionButtonText,
} from '@react-spectrum/s2/ActionButton';
import {
  ActionMenu,
  MenuItem,
  Text as MenuText,
} from '@react-spectrum/s2/ActionMenu';
import { Button } from '@react-spectrum/s2/Button';
import {
  Content,
  Dialog,
  DialogContainer,
  Heading,
} from '@react-spectrum/s2/Dialog';
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTitle,
} from '@react-spectrum/s2/Disclosure';
import { FileTrigger } from '@react-spectrum/s2/FileTrigger';
import { InlineAlert } from '@react-spectrum/s2/InlineAlert';
import AlertDiamond from '@react-spectrum/s2/icons/AlertDiamond';
import AlertTriangle from '@react-spectrum/s2/icons/AlertTriangle';
import ChevronDown from '@react-spectrum/s2/icons/ChevronDown';
import ChevronUp from '@react-spectrum/s2/icons/ChevronUp';
import Code from '@react-spectrum/s2/icons/Code';
import HelpCircle from '@react-spectrum/s2/icons/HelpCircle';
import InfoCircle from '@react-spectrum/s2/icons/InfoCircle';
import Preview from '@react-spectrum/s2/icons/Preview';
import Settings from '@react-spectrum/s2/icons/Settings';
import Share from '@react-spectrum/s2/icons/Share';
import TextIcon from '@react-spectrum/s2/icons/Text';
import ViewList from '@react-spectrum/s2/icons/ViewList';
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { Provider } from '@react-spectrum/s2/Provider';
import { SearchField } from '@react-spectrum/s2/SearchField';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@react-spectrum/s2/SegmentedControl';
import { Switch } from '@react-spectrum/s2/Switch';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Tab, TabList, TabPanel, Tabs } from '@react-spectrum/s2/Tabs';
import { TextField } from '@react-spectrum/s2/TextField';
import { ToastContainer, ToastQueue } from '@react-spectrum/s2/Toast';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { formatMessage, message } from './catalog';
import { ReadAloud } from './ReadAloud';
import { copyShareUrl, readSharedSource, ShareUrlTooLongError } from './share';
import {
  backupDocuments,
  editDocument,
  initialDocuments,
  loadDocuments,
  loadDraft,
  loadPreferences,
  loadSettingValues,
  openDocument,
  restoreDocuments,
  saveDocuments,
  saveDraft,
  savePreferences,
  saveSettingValues,
  sharedEditorFlags,
  type UserPreferences,
} from './storage';
import type {
  ColorSchemePreference,
  EditorController,
  LayoutMode,
  Locale,
  PlaygroundAdapter,
  PlaygroundAnalysis,
  PlaygroundAppProps,
  PlaygroundDiagnostic,
  PlaygroundGuide,
  PlaygroundOutlineEntry,
  PreviewController,
  TextRange,
  WritingDirection,
} from './types';
import { connectWindows } from './windowSession';

const POST_PAINT_WORK_DELAY_MS = 100;

const shellStyle = style({
  display: 'flex',
  flexDirection: 'column',
  height: 'full',
  minHeight: 0,
  overflow: 'hidden',
});

const headerStyle = style({
  alignItems: 'center',
  backgroundColor: 'layer-1',
  borderBottomWidth: 1,
  borderColor: 'gray-300',
  borderStyle: 'solid',
  columnGap: 8,
  display: 'flex',
  flexShrink: 0,
  minHeight: 56,
  paddingX: 12,
  paddingY: 8,
});

const brandStyle = style({
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  minWidth: 0,
});

const brandNameStyle = style({
  color: 'neutral',
  font: 'title-sm',
  margin: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const brandDescriptionStyle = style({
  color: 'gray-700',
  font: 'detail-sm',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const headerActionsStyle = style({
  alignItems: 'center',
  columnGap: 4,
  display: 'flex',
  flexGrow: 1,
  justifyContent: 'end',
  minWidth: 0,
});

const workspaceStyle = style({
  display: 'flex',
  flexGrow: 1,
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
});

const panesStyle = style({
  display: 'grid',
  flexGrow: 1,
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
});

const splitPanesStyle = style({
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
});

const singlePaneStyle = style({
  gridTemplateColumns: 'minmax(0, 1fr)',
});

const desktopPaneStyle = style({
  display: 'flex',
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
});

const hiddenPaneStyle = style({
  display: 'none',
});

const paneStyle = style({
  display: 'flex',
  flexDirection: 'column',
  flexGrow: 1,
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
});

const editorSlotStyle = style({
  display: 'flex',
  flexGrow: 1,
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
});

const editorSessionStyle = style({
  height: 'full',
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
  width: 'full',
});

const editorBorderStyle = style({
  borderEndWidth: 1,
  borderColor: 'gray-300',
  borderStyle: 'solid',
});

const paneHeaderStyle = style({
  alignItems: 'center',
  backgroundColor: 'layer-1',
  borderBottomWidth: 1,
  borderColor: 'gray-300',
  borderStyle: 'solid',
  display: 'flex',
  flexShrink: 0,
  justifyContent: 'space-between',
  minHeight: 48,
  paddingX: 12,
  paddingY: 4,
});

const paneTitleStyle = style({
  color: 'neutral',
  font: 'title-sm',
});

const outlineStyle = style({
  backgroundColor: 'layer-1',
  borderEndWidth: 1,
  borderColor: 'gray-300',
  borderStyle: 'solid',
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  minHeight: 0,
  overflow: 'hidden',
  width: 240,
});

const scrollAreaStyle = style({
  display: 'flex',
  flexDirection: 'column',
  flexGrow: 1,
  margin: 0,
  minHeight: 0,
  overflow: 'auto',
  padding: 12,
  rowGap: 8,
});

const outlineEntryStyle = style({
  alignSelf: 'stretch',
  flexShrink: 0,
  justifySelf: 'stretch',
  width: 'full',
});

const outlineItemStyle = style({
  display: 'flex',
  flexShrink: 0,
  width: 'full',
});

const emptyStyle = style({
  color: 'gray-700',
  font: 'body-sm',
  padding: 12,
});

const previewHostStyle = style({
  flexGrow: 1,
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
});

const centeredStyle = style({
  alignItems: 'center',
  display: 'flex',
  flexDirection: 'column',
  flexGrow: 1,
  justifyContent: 'center',
  minHeight: 0,
  padding: 24,
  rowGap: 12,
});

const diagnosticsStyle = style({
  backgroundColor: 'layer-1',
  borderTopWidth: 1,
  borderColor: 'gray-300',
  borderStyle: 'solid',
  flexShrink: 0,
  maxHeight: 240,
  overflow: 'auto',
});

const dialogStackStyle = style({
  display: 'flex',
  flexDirection: 'column',
  rowGap: 16,
});

const settingsRowStyle = style({
  alignItems: 'center',
  columnGap: 16,
  display: 'flex',
  justifyContent: 'space-between',
  minWidth: 0,
});

const labelStackStyle = style({
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
  rowGap: 2,
});

const descriptionStyle = style({
  color: 'gray-700',
  font: 'body-sm',
});

const guideExampleStyle = style({
  backgroundColor: 'gray-subtle',
  borderRadius: 'default',
  boxSizing: 'border-box',
  font: 'code',
  margin: 0,
  overflow: 'auto',
  padding: 12,
  whiteSpace: 'pre-wrap',
  width: 'full',
});

const mobileToolsStyle = style({
  alignItems: 'center',
  backgroundColor: 'layer-1',
  borderBottomWidth: 1,
  borderColor: 'gray-300',
  borderStyle: 'solid',
  columnGap: 8,
  display: 'flex',
  flexShrink: 0,
  paddingX: 8,
  paddingY: 4,
});

const mobileTabsStyle = style({
  flexBasis: 0,
  flexGrow: 1,
  flexShrink: 1,
  minHeight: 0,
  width: 'full',
});

const mobilePanelStyle = style({
  flexGrow: 1,
  height: 'full',
  minHeight: 0,
});

const mobilePanelContentStyle = style({
  display: 'flex',
  height: 'full',
  minHeight: 0,
});

const EMPTY_ANALYSIS: PlaygroundAnalysis = {
  html: '',
  diagnostics: [],
  outline: [],
};

type InitializationState = 'loading' | 'ready' | 'failed';
type DialogName =
  | 'about'
  | 'archive'
  | 'commands'
  | 'diagnostics'
  | 'guide'
  | 'outline'
  | 'settings'
  | null;

function localized(
  value: { readonly ja: string; readonly en: string },
  locale: Locale,
): string {
  return value[locale];
}

function afterDialogsClose(action: () => void): () => void {
  let attempts = 0;
  let timer = 0;
  const run = () => {
    if (document.querySelector('[role="dialog"]') !== null && attempts < 100) {
      attempts++;
      timer = globalThis.setTimeout(run, 16);
      return;
    }
    action();
  };
  timer = globalThis.setTimeout(run, 0);
  return () => globalThis.clearTimeout(timer);
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(
    () => globalThis.matchMedia?.(query).matches ?? false,
  );
  useEffect(() => {
    const media = globalThis.matchMedia?.(query);
    if (!media) return;
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function useEffectiveColorScheme(
  preference: ColorSchemePreference,
): 'light' | 'dark' {
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  return preference === 'auto' ? (systemDark ? 'dark' : 'light') : preference;
}

function initialSource(adapter: PlaygroundAdapter) {
  const link = readSharedSource(new URL(globalThis.location.href));
  const shared = link.status === 'ok' ? link.source : null;
  const draft = loadDraft(adapter.product.id);
  const saved = draft === null ? null : { active: 0, texts: [draft] };
  const sample = adapter.samples[0]?.source ?? '';
  return {
    initial: initialDocuments(saved, shared, sample),
    shared,
    sample,
    invalidUrl: link.status === 'invalid',
  };
}

function usePersistentEditor({
  adapter,
  documentSlot,
  enabled,
  onChange,
  onError,
  revision,
  settingValues,
  value,
}: {
  readonly adapter: PlaygroundAdapter;
  readonly documentSlot: number;
  readonly enabled: boolean;
  readonly onChange: (value: string) => void;
  readonly onError: () => void;
  readonly revision: number;
  readonly settingValues: Readonly<Record<string, boolean>>;
  readonly value: string;
}): {
  readonly attach: (parent: HTMLDivElement) => void;
  readonly controller: EditorController | null;
  readonly detach: (parent: HTMLDivElement) => void;
} {
  const [host] = useState(() => {
    const element = document.createElement('div');
    element.className = `playground-editor-host ${editorSessionStyle}`;
    return element;
  });
  const controllerRef = useRef<EditorController | null>(null);
  const [controller, setController] = useState<EditorController | null>(null);
  const initialValueRef = useRef(value);
  const latestValueRef = useRef(value);
  const latestSlotRef = useRef(documentSlot);
  const latestSettingValuesRef = useRef(settingValues);
  const restoreFocusRef = useRef(false);
  latestValueRef.current = value;
  latestSlotRef.current = documentSlot;
  latestSettingValuesRef.current = settingValues;

  const attach = useCallback(
    (parent: HTMLDivElement) => {
      parent.append(host);
      if (restoreFocusRef.current) {
        restoreFocusRef.current = false;
        if (host.isConnected && host.closest('[hidden], [inert]') === null) {
          controllerRef.current?.focus();
        }
      }
    },
    [host],
  );

  const detach = useCallback(
    (parent: HTMLDivElement) => {
      if (host.parentElement !== parent) return;
      restoreFocusRef.current = host.contains(document.activeElement);
    },
    [host],
  );

  useEffect(() => {
    if (!enabled) return;
    const initialValue =
      revision === 0 ? initialValueRef.current : latestValueRef.current;
    let disposed = false;
    let secondFrame = 0;
    let timer = 0;
    let ownedController: EditorController | null = null;
    const destroyOwnedController = () => {
      const controller = ownedController;
      ownedController = null;
      if (!controller) return;
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
      try {
        controller.destroy();
      } catch {}
    };
    const mountEditor = () => {
      void Promise.resolve()
        .then(() => adapter.createEditor(host, initialValue, onChange))
        .then((controller) => {
          ownedController = controller;
          if (disposed) {
            destroyOwnedController();
            return;
          }
          controller.setValue(latestValueRef.current, latestSlotRef.current);
          for (const [id, enabled] of Object.entries(
            latestSettingValuesRef.current,
          )) {
            controller.setSetting(id, enabled);
          }
          controllerRef.current = controller;
          setController(controller);
        })
        .catch(() => {
          destroyOwnedController();
          if (disposed) return;
          host.replaceChildren();
          setController(null);
          onError();
        });
    };
    const firstFrame = globalThis.requestAnimationFrame(() => {
      secondFrame = globalThis.requestAnimationFrame(() => {
        if (adapter.createEditorDuringInitialization) {
          timer = globalThis.setTimeout(mountEditor, POST_PAINT_WORK_DELAY_MS);
        } else {
          mountEditor();
        }
      });
    });
    return () => {
      disposed = true;
      globalThis.cancelAnimationFrame(firstFrame);
      globalThis.cancelAnimationFrame(secondFrame);
      globalThis.clearTimeout(timer);
      destroyOwnedController();
      setController(null);
    };
  }, [adapter, enabled, host, onChange, onError, revision]);

  useEffect(() => {
    controllerRef.current?.setValue(value, documentSlot);
  }, [value, documentSlot]);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    for (const [id, enabled] of Object.entries(settingValues)) {
      controller.setSetting(id, enabled);
    }
  }, [settingValues]);

  return { attach, controller, detach };
}

function EditorMount({
  attach,
  detach,
}: {
  readonly attach: (parent: HTMLDivElement) => void;
  readonly detach: (parent: HTMLDivElement) => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const parent = mountRef.current;
    if (!parent) return;
    attach(parent);
    return () => detach(parent);
  }, [attach, detach]);

  return <div className={editorSlotStyle} ref={mountRef} />;
}

function PreviewMount({
  adapter,
  direction,
  editor,
  html,
}: {
  readonly adapter: PlaygroundAdapter;
  readonly direction: WritingDirection;
  readonly editor: EditorController | null;
  readonly html: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<PreviewController | null>(null);
  const initialDirectionRef = useRef(direction);
  const initialHtmlRef = useRef(html);

  useLayoutEffect(() => {
    const parent = mountRef.current;
    if (!parent) return;
    const controller = adapter.createPreview(parent);
    controllerRef.current = controller;
    controller.update(initialHtmlRef.current, initialDirectionRef.current);
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, [adapter]);

  useEffect(() => {
    controllerRef.current?.update(html, direction);
  }, [direction, html]);

  useEffect(() => {
    const preview = mountRef.current;
    if (preview) return editor?.syncScroll?.(preview, direction);
  }, [direction, editor]);

  return (
    <div
      className="playground-preview-host"
      data-writing-direction={direction}
      lang="ja"
      ref={mountRef}
      role="document"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: The scrolling document needs keyboard focus under https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/.
      tabIndex={0}
    />
  );
}

function OutlineList({
  entries,
  locale,
  onJump,
}: {
  readonly entries: readonly PlaygroundOutlineEntry[];
  readonly locale: Locale;
  readonly onJump: (range: TextRange) => void;
}) {
  if (entries.length === 0) {
    return <div className={emptyStyle}>{message(locale, 'outlineEmpty')}</div>;
  }
  return (
    <ul className={scrollAreaStyle}>
      {entries.map((entry) => (
        // biome-ignore lint/a11y/useAriaPropsSupportedByRole: WAI-ARIA 1.2 supports listitem at https://www.w3.org/TR/wai-aria-1.2/#aria-level
        <li
          aria-level={Math.max(1, entry.level)}
          className={outlineItemStyle}
          key={`${entry.level}:${entry.text}:${entry.range?.start ?? 'none'}:${entry.range?.end ?? 'none'}`}
        >
          <ActionButton
            aria-label={formatMessage(locale, 'outlineEntryLabel', {
              level: entry.level,
              text: entry.text,
            })}
            isDisabled={entry.range === null}
            onPress={() => {
              if (entry.range) onJump(entry.range);
            }}
            size="S"
            styles={outlineEntryStyle}
          >
            {`${'　'.repeat(Math.max(0, entry.level - 1))}${entry.text}`}
          </ActionButton>
        </li>
      ))}
    </ul>
  );
}

function diagnosticLabel(
  diagnostic: PlaygroundDiagnostic,
  locale: Locale,
): string {
  const severity = message(
    locale,
    diagnostic.severity === 'error'
      ? 'diagnosticError'
      : diagnostic.severity === 'warning'
        ? 'diagnosticWarning'
        : 'diagnosticInfo',
  );
  const code = diagnostic.code ? ` (${diagnostic.code})` : '';
  return `${severity}: ${localized(diagnostic.message, locale)}${code}`;
}

function DiagnosticIcon({
  severity,
}: {
  readonly severity: PlaygroundDiagnostic['severity'];
}) {
  if (severity === 'error') return <AlertDiamond />;
  if (severity === 'warning') return <AlertTriangle />;
  return <InfoCircle />;
}

function DiagnosticsList({
  diagnostics,
  locale,
  onJump,
}: {
  readonly diagnostics: readonly PlaygroundDiagnostic[];
  readonly locale: Locale;
  readonly onJump: (range: TextRange) => void;
}) {
  if (diagnostics.length === 0) {
    return (
      <div className={emptyStyle}>{message(locale, 'diagnosticsEmpty')}</div>
    );
  }
  return (
    <div className={scrollAreaStyle}>
      {diagnostics.map((diagnostic) => (
        <ActionButton
          key={`${diagnostic.code ?? diagnostic.severity}:${diagnostic.range.start}:${diagnostic.range.end}:${localized(diagnostic.message, locale)}`}
          onPress={() => onJump(diagnostic.range)}
          size="S"
          styles={outlineEntryStyle}
        >
          <DiagnosticIcon severity={diagnostic.severity} />
          <ActionButtonText>
            {diagnosticLabel(diagnostic, locale)}
          </ActionButtonText>
        </ActionButton>
      ))}
    </div>
  );
}

function DiagnosticsDisclosure({
  diagnostics,
  isExpanded,
  locale,
  onExpandedChange,
  onJump,
}: {
  readonly diagnostics: readonly PlaygroundDiagnostic[];
  readonly isExpanded: boolean;
  readonly locale: Locale;
  readonly onExpandedChange: (expanded: boolean) => void;
  readonly onJump: (range: TextRange) => void;
}) {
  return (
    <div className={diagnosticsStyle}>
      <Disclosure
        isExpanded={isExpanded}
        onExpandedChange={onExpandedChange}
        size="S"
      >
        <DisclosureTitle level={2}>
          {`${message(locale, 'diagnostics')} (${diagnostics.length})`}
        </DisclosureTitle>
        <DisclosurePanel>
          <DiagnosticsList
            diagnostics={diagnostics}
            locale={locale}
            onJump={onJump}
          />
        </DisclosurePanel>
      </Disclosure>
    </div>
  );
}

function GuideContent({
  guide,
  locale,
}: {
  readonly guide: PlaygroundGuide;
  readonly locale: Locale;
}) {
  return (
    <div className={dialogStackStyle}>
      <div className={descriptionStyle}>
        {localized(guide.introduction, locale)}
      </div>
      {guide.sections.map((section) => (
        <section className={dialogStackStyle} key={section.id}>
          <Heading level={3}>{localized(section.title, locale)}</Heading>
          <div>{localized(section.body, locale)}</div>
          {section.example && (
            <pre className={guideExampleStyle}>
              <code>{section.example}</code>
            </pre>
          )}
          {section.href && (
            <Link href={section.href} target="_blank">
              {section.href}
            </Link>
          )}
        </section>
      ))}
    </div>
  );
}

const officialArchive =
  /^https:\/\/www\.aozora\.gr\.jp\/cards\/[0-9]+\/files\/[A-Za-z0-9_-]+\.zip$/u;

function ArchiveContent({
  archive,
  locale,
  onImport,
}: {
  readonly archive: NonNullable<PlaygroundAdapter['archive']>;
  readonly locale: Locale;
  readonly onImport: (text: string) => void;
}) {
  const [url, setUrl] = useState(archive.url);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const open = async (input: string | File, chapter = false) => {
    setBusy(true);
    setFailed(false);
    try {
      const text = await archive.read(input, chapter);
      if (host.current) onImport(text);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={dialogStackStyle} ref={host}>
      <div>{message(locale, 'archiveNotice')}</div>
      <TextField
        label={message(locale, 'archiveUrl')}
        onChange={setUrl}
        value={url}
      />
      {officialArchive.test(url) && (
        <Link href={url} rel="noopener noreferrer" target="_blank">
          {message(locale, 'archiveDownload')}
        </Link>
      )}
      <Button
        isDisabled={busy || url !== archive.url}
        onPress={() => void open(url)}
        variant="primary"
      >
        {message(locale, 'archiveOpen')}
      </Button>
      <Button
        isDisabled={busy}
        onPress={() => void open(archive.url, true)}
        variant="secondary"
      >
        {message(locale, 'archiveChapter')}
      </Button>
      <div>{message(locale, 'archiveHelp')}</div>
      <FileTrigger
        acceptedFileTypes={['.zip', 'application/zip']}
        onSelect={(files) => files?.[0] && void open(files[0])}
      >
        <Button isDisabled={busy} variant="secondary">
          {message(locale, 'archiveFile')}
        </Button>
      </FileTrigger>
      {failed && <div role="alert">{message(locale, 'archiveError')}</div>}
    </div>
  );
}

function SettingsContent({
  locale,
  preferences,
  settingValues,
  settings,
  setPreference,
  setSetting,
}: {
  readonly locale: Locale;
  readonly preferences: UserPreferences;
  readonly settingValues: Readonly<Record<string, boolean>>;
  readonly settings: PlaygroundAdapter['settings'];
  readonly setPreference: <Key extends keyof UserPreferences>(
    key: Key,
    value: UserPreferences[Key],
  ) => void;
  readonly setSetting: (id: string, value: boolean) => void;
}) {
  return (
    <div className={dialogStackStyle}>
      <Picker
        label={message(locale, 'theme')}
        onSelectionChange={(key) =>
          setPreference('colorScheme', String(key) as ColorSchemePreference)
        }
        selectedKey={preferences.colorScheme}
      >
        <PickerItem id="auto">{message(locale, 'themeAuto')}</PickerItem>
        <PickerItem id="light">{message(locale, 'themeLight')}</PickerItem>
        <PickerItem id="dark">{message(locale, 'themeDark')}</PickerItem>
      </Picker>
      <Picker
        label={message(locale, 'previewStyle')}
        onSelectionChange={(key) => {
          setPreference('webPreview', key === 'web');
          setPreference(
            'writingDirection',
            key === 'vertical' ? 'vertical' : 'horizontal',
          );
        }}
        selectedKey={
          preferences.writingDirection === 'vertical'
            ? 'vertical'
            : preferences.webPreview
              ? 'web'
              : 'horizontal'
        }
      >
        <PickerItem id="horizontal">
          {message(locale, 'horizontalBook')}
        </PickerItem>
        <PickerItem id="vertical">{message(locale, 'verticalBook')}</PickerItem>
        <PickerItem id="web">{message(locale, 'webPreview')}</PickerItem>
      </Picker>
      <span className={descriptionStyle}>{message(locale, 'speechHelp')}</span>
      <Picker
        label={message(locale, 'language')}
        onSelectionChange={(key) =>
          setPreference('locale', String(key) as Locale)
        }
        selectedKey={preferences.locale}
      >
        <PickerItem id="ja">{message(locale, 'languageJapanese')}</PickerItem>
        <PickerItem id="en">{message(locale, 'languageEnglish')}</PickerItem>
      </Picker>
      {settings.map((setting) => (
        <div className={settingsRowStyle} key={setting.id}>
          <div className={labelStackStyle}>
            <span>{localized(setting.label, locale)}</span>
            <span className={descriptionStyle}>
              {localized(setting.description, locale)}
            </span>
          </div>
          <Switch
            aria-label={localized(setting.label, locale)}
            isSelected={settingValues[setting.id] ?? setting.defaultValue}
            onChange={(value) => setSetting(setting.id, value)}
          />
        </div>
      ))}
    </div>
  );
}

function CommandContent({
  adapter,
  locale,
  onRun,
}: {
  readonly adapter: PlaygroundAdapter;
  readonly locale: Locale;
  readonly onRun: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const commands = adapter.commands.filter((command) =>
    localized(command.label, locale)
      .toLocaleLowerCase(locale)
      .includes(query.toLocaleLowerCase(locale)),
  );
  return (
    <div className={dialogStackStyle}>
      <SearchField
        aria-label={message(locale, 'commandSearch')}
        autoFocus
        onChange={setQuery}
        value={query}
      />
      {commands.length === 0 ? (
        <div className={emptyStyle}>{message(locale, 'commandEmpty')}</div>
      ) : (
        commands.map((command) => (
          <div className={labelStackStyle} key={command.id}>
            <Button
              aria-describedby={
                command.shortcut ? `shortcut-${command.id}` : undefined
              }
              onPress={() => onRun(command.id)}
              styles={style({ width: 'full' })}
              variant="secondary"
            >
              {localized(command.label, locale)}
            </Button>
            {command.shortcut && (
              <span
                className={style({
                  color: 'gray-700',
                  font: 'body-sm',
                  textAlign: 'center',
                })}
                id={`shortcut-${command.id}`}
              >
                {message(locale, 'shortcut')} <kbd>{command.shortcut}</kbd>
              </span>
            )}
          </div>
        ))
      )}
    </div>
  );
}

function ActiveDialog({
  adapter,
  dialog,
  locale,
  onDismiss,
  onImport,
  onJump,
  onRunCommand,
  preferences,
  setPreference,
  settingValues,
  setSetting,
  analysis,
}: {
  readonly adapter: PlaygroundAdapter;
  readonly analysis: PlaygroundAnalysis;
  readonly dialog: DialogName;
  readonly locale: Locale;
  readonly onDismiss: () => void;
  readonly onImport: (source: string) => void;
  readonly onJump: (range: TextRange) => void;
  readonly onRunCommand: (id: string) => void;
  readonly preferences: UserPreferences;
  readonly setPreference: <Key extends keyof UserPreferences>(
    key: Key,
    value: UserPreferences[Key],
  ) => void;
  readonly settingValues: Readonly<Record<string, boolean>>;
  readonly setSetting: (id: string, value: boolean) => void;
}) {
  let title = '';
  let content = null;
  switch (dialog) {
    case 'archive':
      title = message(locale, 'importWork');
      content = adapter.archive && (
        <ArchiveContent
          archive={adapter.archive}
          locale={locale}
          onImport={onImport}
        />
      );
      break;
    case 'guide':
      title = localized(adapter.guide.title, locale);
      content = <GuideContent guide={adapter.guide} locale={locale} />;
      break;
    case 'settings':
      title = message(locale, 'settings');
      content = (
        <SettingsContent
          locale={locale}
          preferences={preferences}
          settingValues={settingValues}
          settings={adapter.settings}
          setPreference={setPreference}
          setSetting={setSetting}
        />
      );
      break;
    case 'about':
      title = message(locale, 'about');
      content = (
        <div className={dialogStackStyle}>
          <div>{localized(adapter.product.description, locale)}</div>
          <div>
            {`${message(locale, 'aboutEngine')}: ${adapter.product.engineVersion}`}
          </div>
          <Link href={adapter.product.repositoryUrl} target="_blank">
            {message(locale, 'aboutRepository')}
          </Link>
        </div>
      );
      break;
    case 'commands':
      title = message(locale, 'commandPalette');
      content = (
        <CommandContent
          adapter={adapter}
          locale={locale}
          onRun={onRunCommand}
        />
      );
      break;
    case 'outline':
      title = message(locale, 'outline');
      content = (
        <OutlineList
          entries={analysis.outline}
          locale={locale}
          onJump={onJump}
        />
      );
      break;
    case 'diagnostics':
      title = `${message(locale, 'diagnostics')} (${analysis.diagnostics.length})`;
      content = (
        <DiagnosticsList
          diagnostics={analysis.diagnostics}
          locale={locale}
          onJump={onJump}
        />
      );
      break;
    default:
      break;
  }

  return (
    <DialogContainer onDismiss={onDismiss}>
      {dialog && (
        <Dialog isDismissible size="L">
          <Heading slot="title">{title}</Heading>
          <Content>{content}</Content>
        </Dialog>
      )}
    </DialogContainer>
  );
}

function DirectionControl({
  direction,
  locale,
  onChange,
}: {
  readonly direction: WritingDirection;
  readonly locale: Locale;
  readonly onChange: (direction: WritingDirection) => void;
}) {
  return (
    <SegmentedControl
      aria-label={message(locale, 'direction')}
      onSelectionChange={(key) => onChange(String(key) as WritingDirection)}
      selectedKey={direction}
    >
      <SegmentedControlItem id="horizontal">
        {message(locale, 'writingHorizontal')}
      </SegmentedControlItem>
      <SegmentedControlItem id="vertical">
        {message(locale, 'writingVertical')}
      </SegmentedControlItem>
    </SegmentedControl>
  );
}

function PreviewPane({
  adapter,
  analysis,
  analysisError,
  diagnosticsExpanded,
  direction,
  editor,
  locale,
  onDiagnosticsExpandedChange,
  onDirectionChange,
  onJump,
  showDiagnostics,
}: {
  readonly adapter: PlaygroundAdapter;
  readonly analysis: PlaygroundAnalysis;
  readonly analysisError: boolean;
  readonly diagnosticsExpanded: boolean;
  readonly direction: WritingDirection;
  readonly editor: EditorController | null;
  readonly locale: Locale;
  readonly onDiagnosticsExpandedChange: (expanded: boolean) => void;
  readonly onDirectionChange: (direction: WritingDirection) => void;
  readonly onJump: (range: TextRange) => void;
  readonly showDiagnostics: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  return (
    <section className={paneStyle} aria-label={message(locale, 'preview')}>
      <div className={paneHeaderStyle}>
        <span className={paneTitleStyle}>{message(locale, 'preview')}</span>
        <ReadAloud host={host} html={analysis.html} locale={locale} />
        <DirectionControl
          direction={direction}
          locale={locale}
          onChange={onDirectionChange}
        />
      </div>
      {analysisError && (
        <InlineAlert variant="negative">
          <Heading>{message(locale, 'analyzeFailed')}</Heading>
        </InlineAlert>
      )}
      <div className={previewHostStyle} ref={host}>
        <PreviewMount
          adapter={adapter}
          direction={direction}
          editor={editor}
          html={analysis.html}
        />
      </div>
      {showDiagnostics && (
        <DiagnosticsDisclosure
          diagnostics={analysis.diagnostics}
          isExpanded={diagnosticsExpanded}
          locale={locale}
          onExpandedChange={onDiagnosticsExpandedChange}
          onJump={onJump}
        />
      )}
    </section>
  );
}

function EditorPane({
  attachEditor,
  detachEditor,
  endCollaboration,
  locale,
}: {
  readonly attachEditor: (parent: HTMLDivElement) => void;
  readonly detachEditor: (parent: HTMLDivElement) => void;
  readonly endCollaboration?: () => void;
  readonly locale: Locale;
}) {
  return (
    <section
      className={`${paneStyle} ${editorBorderStyle}`}
      aria-label={message(locale, 'editor')}
    >
      <div className={paneHeaderStyle}>
        <span className={paneTitleStyle}>{message(locale, 'editor')}</span>
        {endCollaboration && (
          <ActionButton onPress={endCollaboration}>
            {message(locale, 'endCollaboration')}
          </ActionButton>
        )}
      </div>
      <EditorMount attach={attachEditor} detach={detachEditor} />
    </section>
  );
}

function LayoutControl({
  layout,
  locale,
  onChange,
}: {
  readonly layout: LayoutMode;
  readonly locale: Locale;
  readonly onChange: (layout: LayoutMode) => void;
}) {
  return (
    <SegmentedControl
      aria-label={message(locale, 'layout')}
      onSelectionChange={(key) => onChange(String(key) as LayoutMode)}
      selectedKey={layout}
    >
      <SegmentedControlItem id="editor">
        {message(locale, 'layoutEditor')}
      </SegmentedControlItem>
      <SegmentedControlItem id="split">
        {message(locale, 'layoutSplit')}
      </SegmentedControlItem>
      <SegmentedControlItem id="preview">
        {message(locale, 'layoutPreview')}
      </SegmentedControlItem>
    </SegmentedControl>
  );
}

const COLLABORATE = 'playground.collaborate';

function useCollaboration(
  editor: EditorController | null,
  locale: Locale,
  slot: number,
) {
  const [session, setSession] = useState<{
    editor: EditorController;
    connection: AbortController;
    slot: number;
  } | null>(null);
  const stop = useCallback(() => session?.connection.abort(), [session]);
  useLayoutEffect(() => {
    if (!session) return;
    if (editor !== session.editor || slot !== session.slot) stop();
    return stop;
  }, [editor, session, slot, stop]);
  const start = () => {
    if (!editor?.collaborate || session) return;
    const connection = new AbortController();
    setSession({ editor, connection, slot });
    connection.signal.addEventListener('abort', () => {
      setSession(null);
      const reason = connection.signal.reason;
      if (reason === 'error' || reason === 'timeout') {
        ToastQueue.negative(message(locale, 'collaborationFailed'));
      }
    });
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = `coedit-${locale}`;
    try {
      const peer = window.open(url, '_blank');
      void connectWindows(editor, 'host', peer, connection).catch(() =>
        connection.abort('error'),
      );
    } catch {
      connection.abort('error');
    }
  };
  return { start, stop, active: !!session };
}

function CollaborationGuest({
  adapter,
  locale,
}: PlaygroundAppProps & { readonly locale: Locale }) {
  const parent = useRef<HTMLDivElement>(null);
  const session = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<
    'guestWaiting' | 'guestEditing' | 'guestEnded' | 'collaborationFailed'
  >('guestWaiting');
  const [source, setSource] = useState('');
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = message(locale, 'collaboration');
    adapter.setLocale?.(locale);
    const connection = new AbortController();
    const { signal } = connection;
    session.current = connection;
    let editor: EditorController | undefined;
    let text = '';
    signal.addEventListener('abort', () => {
      queueMicrotask(() => editor?.destroy());
      if (session.current !== connection) return;
      setSource(text);
      setStatus(
        signal.reason === 'timeout' || signal.reason === 'error'
          ? 'collaborationFailed'
          : 'guestEnded',
      );
    });
    async function start() {
      await adapter.initialize();
      if (signal.aborted || !parent.current) return;
      editor = await adapter.createEditor(parent.current, '', (value) => {
        text = value;
      });
      if (signal.aborted) {
        editor.destroy();
        return;
      }
      await connectWindows(editor, 'guest', window.opener, connection);
      if (!signal.aborted) setStatus('guestEditing');
    }
    void start().catch(() => connection.abort('error'));
    return () => {
      session.current = null;
      connection.abort();
    };
  }, [adapter, locale]);

  const ended = status === 'guestEnded' || status === 'collaborationFailed';
  return (
    <Provider background="base" locale={locale} styles={shellStyle}>
      <header className={paneHeaderStyle}>
        <h1 className={brandNameStyle}>{message(locale, 'collaboration')}</h1>
        {!ended && (
          <ActionButton onPress={() => session.current?.abort()}>
            {message(locale, 'endCollaboration')}
          </ActionButton>
        )}
      </header>
      <main className={paneStyle}>
        <div className={paneHeaderStyle} role="status">
          <span className={style({ font: 'body' })}>
            {message(locale, status)}
          </span>
        </div>
        {ended ? (
          <div className={scrollAreaStyle}>
            <pre className={guideExampleStyle}>{source}</pre>
          </div>
        ) : (
          <div
            className={`playground-editor-host ${editorSessionStyle}`}
            inert={status !== 'guestEditing'}
            ref={parent}
          />
        )}
      </main>
    </Provider>
  );
}

export function PlaygroundApp({ adapter }: PlaygroundAppProps) {
  const { hash } = window.location;
  if (hash === '#coedit-en' || hash === '#coedit-ja') {
    return (
      <CollaborationGuest
        adapter={adapter}
        locale={hash === '#coedit-ja' ? 'ja' : 'en'}
      />
    );
  }
  return <Workspace adapter={adapter} />;
}

function Workspace({ adapter }: PlaygroundAppProps) {
  const boot = useMemo(() => initialSource(adapter), [adapter]);
  const [documents, setDocuments] = useState(boot.initial);
  const [loaded, setLoaded] = useState(false);
  const source = documents.texts[documents.active] ?? '';
  const [preferences, setPreferences] = useState(loadPreferences);
  const [settingValues, setSettingValues] = useState(() =>
    loadSettingValues(adapter.product.id, adapter.settings),
  );
  const [initialization, setInitialization] =
    useState<InitializationState>('loading');
  const [analysis, setAnalysis] = useState<PlaygroundAnalysis>(EMPTY_ANALYSIS);
  const [analysisError, setAnalysisError] = useState(false);
  const [diagnosticsExpanded, setDiagnosticsExpanded] = useState(false);
  const [dialog, setDialog] = useState<DialogName>(null);
  const [selectedSample, setSelectedSample] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [editorMountFailed, setEditorMountFailed] = useState(false);
  const [editorMountRevision, setEditorMountRevision] = useState(0);
  const [pendingJump, setPendingJump] = useState<TextRange | null>(null);
  const [pendingCommand, setPendingCommand] = useState<string | null>(null);
  const isMobile = useMedia('(max-width: 767px)');
  const coarse = useMedia('(pointer: coarse)');
  const touch = isMobile && coarse;
  const [toolsOpen, setToolsOpen] = useState(true);
  const isCompact = useMedia('(max-width: 1100px)');
  const colorScheme = useEffectiveColorScheme(preferences.colorScheme);
  const revisionRef = useRef(0);
  const initializationRevisionRef = useRef(0);
  const previousAttentionDiagnostics = useRef<Map<string, number> | null>(null);
  const storageFailureShownRef = useRef(false);
  const dialogReturnFocusRef = useRef<{
    readonly element: HTMLElement | null;
    readonly fallbackId: string | null;
  }>({ element: null, fallbackId: null });

  const locale = preferences.locale;
  const setPreference = useCallback(
    <Key extends keyof UserPreferences>(
      key: Key,
      value: UserPreferences[Key],
    ) => {
      setPreferences((current) => ({ ...current, [key]: value }));
    },
    [],
  );

  const onEditorChange = useCallback((value: string) => {
    setSelectedSample(null);
    setDocuments((current) => editDocument(current, value));
  }, []);

  const onEditorError = useCallback(() => {
    setEditorMountFailed(true);
  }, []);

  const {
    attach: attachEditor,
    controller: editorController,
    detach: detachEditor,
  } = usePersistentEditor({
    adapter,
    documentSlot: documents.active,
    enabled:
      adapter.createEditorDuringInitialization || initialization === 'ready',
    onChange: onEditorChange,
    onError: onEditorError,
    revision: editorMountRevision,
    settingValues,
    value: source,
  });

  const collaboration = useCollaboration(
    editorController,
    locale,
    documents.active,
  );
  const stopCollaboration = collaboration.stop;
  const commandAdapter =
    loaded && editorController?.collaborate && !collaboration.active
      ? {
          ...adapter,
          commands: [
            ...adapter.commands,
            {
              id: COLLABORATE,
              label: {
                en: message('en', 'coedit'),
                ja: message('ja', 'coedit'),
              },
            },
          ],
        }
      : adapter;

  const openDialog = useCallback(
    (nextDialog: Exclude<DialogName, null>, fallbackId?: string) => {
      const activeElement = document.activeElement;
      dialogReturnFocusRef.current = {
        element: activeElement instanceof HTMLElement ? activeElement : null,
        fallbackId: fallbackId ?? null,
      };
      setDialog(nextDialog);
    },
    [],
  );

  const dismissDialog = useCallback(() => {
    const returnFocus = dialogReturnFocusRef.current;
    dialogReturnFocusRef.current = { element: null, fallbackId: null };
    setDialog(null);
    afterDialogsClose(() => {
      const connectedElement = returnFocus.element?.isConnected
        ? returnFocus.element
        : null;
      const fallbackElement = returnFocus.fallbackId
        ? document.getElementById(returnFocus.fallbackId)
        : null;
      const target = connectedElement ?? fallbackElement;
      if (!target) return;
      // DialogContainer also schedules its own restoration work. Focusing
      // after two frames makes the explicit, locale-safe target the final
      // destination in browsers where the Provider replaced the trigger.
      globalThis.requestAnimationFrame(() => {
        globalThis.requestAnimationFrame(() => {
          const activeElement = document.activeElement;
          if (
            activeElement instanceof HTMLElement &&
            activeElement !== document.body &&
            activeElement !== document.documentElement &&
            activeElement !== target
          ) {
            return;
          }
          target.focus();
        });
      });
    });
  }, []);

  const reportStorageResult = useCallback(
    (saved: boolean) => {
      if (saved) {
        storageFailureShownRef.current = false;
      } else if (!storageFailureShownRef.current) {
        storageFailureShownRef.current = true;
        ToastQueue.negative(message(locale, 'storageFailed'));
      }
    },
    [locale],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${adapter.product.name} — ${localized(
      adapter.product.description,
      locale,
    )}`;
    adapter.setLocale?.(locale);
  }, [adapter, locale]);

  useEffect(() => {
    document.documentElement.dataset.colorScheme = colorScheme;
  }, [colorScheme]);

  useEffect(() => {
    reportStorageResult(savePreferences(preferences));
  }, [preferences, reportStorageResult]);

  useEffect(() => {
    let disposed = false;
    void loadDocuments(adapter.product.id).then((saved) => {
      if (disposed) return;
      if (saved) {
        const restored = initialDocuments(saved, boot.shared, boot.sample);
        setDocuments((current) =>
          restoreDocuments(restored, boot.initial, current),
        );
      }
      setLoaded(true);
    });
    return () => {
      disposed = true;
    };
  }, [adapter.product.id, boot]);

  useEffect(() => {
    if (!loaded) return;
    const product = adapter.product.id;
    let saved = false;
    const persist = () => {
      void saveDocuments(product, documents).then((ok) => {
        saved = ok;
        reportStorageResult(ok);
      });
    };
    const flush = () => {
      if (saved) return;
      if (documents.texts.length === 1) saveDraft(product, source);
      if (!backupDocuments(product, documents)) persist();
    };
    const pending = globalThis.setTimeout(persist, 300);
    globalThis.addEventListener('pagehide', flush);
    return () => {
      globalThis.clearTimeout(pending);
      globalThis.removeEventListener('pagehide', flush);
    };
  }, [adapter.product.id, documents, loaded, reportStorageResult, source]);

  const initialize = useCallback(() => {
    const revision = ++initializationRevisionRef.current;
    setInitialization('loading');
    Promise.resolve()
      .then(() => adapter.initialize())
      .then(
        () => {
          if (revision === initializationRevisionRef.current) {
            setInitialization('ready');
          }
        },
        () => {
          if (revision === initializationRevisionRef.current) {
            setInitialization('failed');
          }
        },
      );
  }, [adapter]);

  const retryInitialization = useCallback(() => {
    if (editorMountFailed) {
      setEditorMountFailed(false);
      setEditorMountRevision((revision) => revision + 1);
    }
    if (initialization === 'failed') {
      initialize();
    }
  }, [editorMountFailed, initialization, initialize]);

  useEffect(() => {
    if (!adapter.createEditorDuringInitialization) {
      initialize();
      return;
    }
    let secondFrame = 0;
    let timer = 0;
    const firstFrame = globalThis.requestAnimationFrame(() => {
      secondFrame = globalThis.requestAnimationFrame(() => {
        timer = globalThis.setTimeout(initialize, POST_PAINT_WORK_DELAY_MS);
      });
    });
    return () => {
      globalThis.cancelAnimationFrame(firstFrame);
      globalThis.cancelAnimationFrame(secondFrame);
      globalThis.clearTimeout(timer);
    };
  }, [adapter.createEditorDuringInitialization, initialize]);

  useEffect(() => {
    if (
      adapter.createEditorDuringInitialization &&
      initialization === 'failed' &&
      isMobile
    ) {
      setMobilePane('preview');
    }
  }, [adapter.createEditorDuringInitialization, initialization, isMobile]);

  useEffect(() => {
    if (initialization !== 'ready') return;
    const revision = ++revisionRef.current;
    const abort = new AbortController();
    const pending = globalThis.setTimeout(() => {
      Promise.resolve()
        .then(() =>
          adapter.analyze(source, { locale, revision, signal: abort.signal }),
        )
        .then((result) => {
          if (abort.signal.aborted || revision !== revisionRef.current) return;
          setAnalysis(result);
          setAnalysisError(false);
          const attentionDiagnostics = new Map<string, number>();
          for (const diagnostic of result.diagnostics) {
            if (diagnostic.severity === 'info') continue;
            const key = JSON.stringify([
              diagnostic.severity,
              diagnostic.code ?? '',
              diagnostic.message.ja,
              diagnostic.message.en,
            ]);
            attentionDiagnostics.set(
              key,
              (attentionDiagnostics.get(key) ?? 0) + 1,
            );
          }
          const previous = previousAttentionDiagnostics.current;
          if (
            previous !== null &&
            [...attentionDiagnostics].some(
              ([key, count]) => count > (previous.get(key) ?? 0),
            )
          ) {
            setDiagnosticsExpanded(true);
          }
          previousAttentionDiagnostics.current = attentionDiagnostics;
        })
        .catch(() => {
          if (abort.signal.aborted || revision !== revisionRef.current) return;
          setAnalysisError(true);
        });
    }, 100);
    return () => {
      globalThis.clearTimeout(pending);
      abort.abort();
    };
  }, [adapter, initialization, locale, source]);

  useEffect(() => {
    if (!boot.invalidUrl) return;
    ToastQueue.negative(message(locale, 'urlInvalid'));
  }, [boot.invalidUrl, locale]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLocaleLowerCase() === 'p' &&
        event.shiftKey &&
        (event.ctrlKey || event.metaKey)
      ) {
        event.preventDefault();
        openDialog('commands');
      }
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => globalThis.removeEventListener('keydown', onKeyDown);
  }, [openDialog]);

  useEffect(() => {
    if (!pendingJump || !editorController) return;
    return afterDialogsClose(() => {
      editorController.revealRange(pendingJump);
      editorController.focus();
      setPendingJump(null);
    });
  }, [editorController, pendingJump]);

  useEffect(() => {
    if (!pendingCommand || !editorController) return;
    const command = pendingCommand;
    return afterDialogsClose(() => {
      editorController.runCommand(command);
      editorController.focus();
      setPendingCommand(null);
    });
  }, [editorController, pendingCommand]);

  const setSetting = useCallback(
    (id: string, value: boolean) => {
      setSettingValues((current) => {
        const next = { ...current, [id]: value };
        reportStorageResult(saveSettingValues(adapter.product.id, next));
        return next;
      });
      editorController?.setSetting(id, value);
    },
    [adapter.product.id, editorController, reportStorageResult],
  );

  const jumpToRange = useCallback(
    (range: TextRange) => {
      setDialog(null);
      if (isMobile) {
        setMobilePane('editor');
        setPendingJump(range);
        return;
      }
      if (preferences.layout === 'preview') {
        setPreference('layout', 'split');
        setPendingJump(range);
        return;
      }
      if (editorController) {
        editorController.revealRange(range);
        editorController.focus();
      } else {
        setPreference('layout', 'split');
        setPendingJump(range);
      }
    },
    [editorController, isMobile, preferences.layout, setPreference],
  );

  const runCommand = useCallback(
    (id: string) => {
      setDialog(null);
      if (isMobile) setMobilePane('editor');
      if (
        !isMobile &&
        (!editorController || preferences.layout === 'preview')
      ) {
        setPreference('layout', 'split');
      }
      setPendingCommand(id);
    },
    [editorController, isMobile, preferences.layout, setPreference],
  );

  const loadSample = useCallback(
    (id: string) => {
      if (id === 'archive') return openDialog('archive');
      const sample = adapter.samples.find((candidate) => candidate.id === id);
      if (!sample && id !== 'new-document') return;
      stopCollaboration();
      setSelectedSample(sample?.id ?? null);
      setDocuments((current) => openDocument(current, sample?.source ?? ''));
      setEditorMountRevision((revision) => revision + 1);
      setMobilePane('editor');
      if (sample) ToastQueue.positive(message(locale, 'sampleLoaded'));
    },
    [adapter.samples, locale, openDialog, stopCollaboration],
  );

  const share = useCallback(() => {
    const flags = sharedEditorFlags(
      preferences.writingDirection,
      adapter.settings,
      settingValues,
    );
    copyShareUrl(source, flags).then(
      () => ToastQueue.positive(message(locale, 'shareCopied')),
      (error: unknown) =>
        ToastQueue.negative(
          message(
            locale,
            error instanceof ShareUrlTooLongError
              ? 'shareTooLong'
              : 'shareFailed',
          ),
        ),
    );
  }, [
    adapter.settings,
    locale,
    preferences.writingDirection,
    settingValues,
    source,
  ]);

  const menuAction = useCallback(
    (key: React.Key) => {
      const action = String(key);
      if (action.startsWith('sample:')) {
        loadSample(action.slice('sample:'.length));
        return;
      }
      if (action.startsWith('layout:')) {
        setPreference('layout', action.slice('layout:'.length) as LayoutMode);
        return;
      }
      switch (action) {
        case 'commands':
        case 'guide':
        case 'settings':
        case 'about':
          openDialog(action, 'playground-overflow-trigger');
          break;
        case 'outline':
          setPreference('outlineOpen', !preferences.outlineOpen);
          break;
        case 'share':
          share();
          break;
        default:
          break;
      }
    },
    [loadSample, openDialog, preferences.outlineOpen, setPreference, share],
  );

  const headerMenu = (
    <ActionMenu
      aria-label={message(locale, 'more')}
      id="playground-overflow-trigger"
      onAction={menuAction}
      size={touch ? 'L' : 'M'}
    >
      <MenuItem id="sample:new-document">
        <TextIcon />
        <MenuText>{message(locale, 'newDocument')}</MenuText>
      </MenuItem>
      {adapter.archive && (
        <MenuItem id="sample:archive">{message(locale, 'importWork')}</MenuItem>
      )}
      {adapter.samples.map((sample) => (
        <MenuItem id={`sample:${sample.id}`} key={sample.id}>
          <TextIcon />
          <MenuText>{localized(sample.title, locale)}</MenuText>
        </MenuItem>
      ))}
      {!isMobile && (
        <MenuItem id="layout:editor">
          <TextIcon />
          <MenuText>{message(locale, 'layoutEditor')}</MenuText>
        </MenuItem>
      )}
      {!isMobile && (
        <MenuItem id="layout:split">
          <TextIcon />
          <MenuText>{message(locale, 'layoutSplit')}</MenuText>
        </MenuItem>
      )}
      {!isMobile && (
        <MenuItem id="layout:preview">
          <Preview />
          <MenuText>{message(locale, 'layoutPreview')}</MenuText>
        </MenuItem>
      )}
      {!isMobile && (
        <MenuItem id="outline">
          <ViewList />
          <MenuText>{message(locale, 'outline')}</MenuText>
        </MenuItem>
      )}
      <MenuItem id="commands">
        <Code />
        <MenuText>{message(locale, 'commands')}</MenuText>
      </MenuItem>
      <MenuItem id="guide">
        <HelpCircle />
        <MenuText>{message(locale, 'guide')}</MenuText>
      </MenuItem>
      <MenuItem id="share">
        <Share />
        <MenuText>{message(locale, 'share')}</MenuText>
      </MenuItem>
      <MenuItem id="settings">
        <Settings />
        <MenuText>{message(locale, 'settings')}</MenuText>
      </MenuItem>
      <MenuItem id="about">
        <InfoCircle />
        <MenuText>{message(locale, 'about')}</MenuText>
      </MenuItem>
    </ActionMenu>
  );

  const displayInitialization: InitializationState = editorMountFailed
    ? 'failed'
    : initialization;
  const failureHeading = message(
    locale,
    editorMountFailed ? 'editorInitializationFailed' : 'initializationFailed',
  );
  const failureHint = message(
    locale,
    editorMountFailed ? 'editorInitializationHint' : 'initializationHint',
  );
  const editorPane = (
    <EditorPane
      attachEditor={attachEditor}
      detachEditor={detachEditor}
      endCollaboration={collaboration.active ? stopCollaboration : undefined}
      locale={locale}
    />
  );
  const previewPane =
    displayInitialization === 'ready' ? (
      <PreviewPane
        adapter={adapter}
        analysis={analysis}
        analysisError={analysisError}
        diagnosticsExpanded={diagnosticsExpanded}
        direction={preferences.writingDirection}
        editor={editorController}
        locale={locale}
        onDiagnosticsExpandedChange={setDiagnosticsExpanded}
        onDirectionChange={(direction) =>
          setPreference('writingDirection', direction)
        }
        onJump={jumpToRange}
        showDiagnostics={!isMobile}
      />
    ) : (
      <section aria-label={message(locale, 'preview')} className={paneStyle}>
        <div className={paneHeaderStyle}>
          <span className={paneTitleStyle}>{message(locale, 'preview')}</span>
        </div>
        {displayInitialization === 'loading' ? (
          <div className={centeredStyle} role="status">
            <ProgressCircle
              aria-label={message(locale, 'initializing')}
              isIndeterminate
            />
            <span>{message(locale, 'initializing')}</span>
          </div>
        ) : (
          <div className={centeredStyle}>
            <InlineAlert autoFocus variant="negative">
              <Heading>{failureHeading}</Heading>
              <Content>{failureHint}</Content>
            </InlineAlert>
            <Button onPress={retryInitialization} variant="accent">
              {message(locale, 'retry')}
            </Button>
          </div>
        )}
      </section>
    );

  let workspace: ReactNode;
  if (
    displayInitialization === 'loading' &&
    !adapter.createEditorDuringInitialization
  ) {
    workspace = (
      <div className={centeredStyle} role="status">
        <ProgressCircle
          aria-label={message(locale, 'initializing')}
          isIndeterminate
        />
        <span>{message(locale, 'initializing')}</span>
      </div>
    );
  } else if (
    displayInitialization === 'failed' &&
    !adapter.createEditorDuringInitialization
  ) {
    workspace = (
      <div className={centeredStyle}>
        <InlineAlert autoFocus variant="negative">
          <Heading>{failureHeading}</Heading>
          <Content>{failureHint}</Content>
        </InlineAlert>
        <Button onPress={retryInitialization} variant="accent">
          {message(locale, 'retry')}
        </Button>
      </div>
    );
  } else if (isMobile) {
    workspace = (
      <div className={paneStyle}>
        <div
          className={touch && !toolsOpen ? hiddenPaneStyle : mobileToolsStyle}
          id="playground-mobile-tools"
        >
          <ActionButton
            id="playground-mobile-outline-trigger"
            isDisabled={displayInitialization !== 'ready'}
            onPress={() =>
              openDialog('outline', 'playground-mobile-outline-trigger')
            }
            size={touch ? 'L' : 'S'}
          >
            {!touch && <ViewList />}
            <ActionButtonText>{message(locale, 'outline')}</ActionButtonText>
          </ActionButton>
          <ActionButton
            id="playground-mobile-diagnostics-trigger"
            isDisabled={displayInitialization !== 'ready'}
            onPress={() =>
              openDialog('diagnostics', 'playground-mobile-diagnostics-trigger')
            }
            size={touch ? 'L' : 'S'}
          >
            {!touch && <InfoCircle />}
            <ActionButtonText>
              {`${message(locale, 'diagnostics')} (${analysis.diagnostics.length})`}
            </ActionButtonText>
          </ActionButton>
        </div>
        <Tabs
          aria-label={message(locale, 'layout')}
          onSelectionChange={(key) =>
            setMobilePane(String(key) as 'editor' | 'preview')
          }
          selectedKey={mobilePane}
          styles={mobileTabsStyle}
        >
          <TabList>
            <Tab id="editor">
              <TextIcon />
              <ActionButtonText>{message(locale, 'editor')}</ActionButtonText>
            </Tab>
            <Tab id="preview">
              <Preview />
              <ActionButtonText>{message(locale, 'preview')}</ActionButtonText>
            </Tab>
          </TabList>
          <TabPanel id="editor" shouldForceMount styles={mobilePanelStyle}>
            <div className={mobilePanelContentStyle}>{editorPane}</div>
          </TabPanel>
          <TabPanel id="preview" styles={mobilePanelStyle}>
            <div className={mobilePanelContentStyle}>{previewPane}</div>
          </TabPanel>
        </Tabs>
      </div>
    );
  } else {
    const forceSplit = displayInitialization !== 'ready';
    workspace = (
      <div className={workspaceStyle}>
        {displayInitialization === 'ready' && preferences.outlineOpen && (
          <aside
            className={outlineStyle}
            aria-label={message(locale, 'outline')}
          >
            <div className={paneHeaderStyle}>
              <span className={paneTitleStyle}>
                {message(locale, 'outline')}
              </span>
            </div>
            <OutlineList
              entries={analysis.outline}
              locale={locale}
              onJump={jumpToRange}
            />
          </aside>
        )}
        <div
          className={`${panesStyle} ${
            forceSplit || preferences.layout === 'split'
              ? splitPanesStyle
              : singlePaneStyle
          }`}
        >
          <div
            className={
              !forceSplit && preferences.layout === 'preview'
                ? hiddenPaneStyle
                : desktopPaneStyle
            }
            hidden={!forceSplit && preferences.layout === 'preview'}
          >
            {editorPane}
          </div>
          <div
            className={
              !forceSplit && preferences.layout === 'editor'
                ? hiddenPaneStyle
                : desktopPaneStyle
            }
            hidden={!forceSplit && preferences.layout === 'editor'}
          >
            {previewPane}
          </div>
        </div>
      </div>
    );
  }

  const tabs = documents.texts.map((_, id) => ({ id }));
  return (
    <Provider
      background="base"
      colorScheme={colorScheme}
      locale={locale === 'ja' ? 'ja-JP' : 'en-US'}
      styles={shellStyle}
    >
      <header className={headerStyle}>
        <div className={brandStyle}>
          <h1 className={brandNameStyle}>{adapter.product.name}</h1>
          {!isCompact && (
            <span className={brandDescriptionStyle}>
              {localized(adapter.product.description, locale)}
            </span>
          )}
        </div>
        <div className={headerActionsStyle}>
          {touch && (
            <ActionButton
              aria-controls="playground-mobile-tools"
              aria-expanded={toolsOpen}
              aria-label={message(
                locale,
                toolsOpen ? 'hideTools' : 'showTools',
              )}
              onPress={() => setToolsOpen(!toolsOpen)}
              size="L"
            >
              {toolsOpen ? <ChevronUp /> : <ChevronDown />}
            </ActionButton>
          )}
          {isCompact ? (
            headerMenu
          ) : (
            <>
              <Picker
                aria-label={message(locale, 'sample')}
                onSelectionChange={(key) => loadSample(String(key))}
                placeholder={message(locale, 'sample')}
                selectedKey={selectedSample}
                styles={style({ width: 240 })}
              >
                <PickerItem id="new-document">
                  {message(locale, 'newDocument')}
                </PickerItem>
                {adapter.archive && (
                  <PickerItem id="archive">
                    {message(locale, 'importWork')}
                  </PickerItem>
                )}
                {adapter.samples.map((sample) => (
                  <PickerItem id={sample.id} key={sample.id}>
                    {localized(sample.title, locale)}
                  </PickerItem>
                ))}
              </Picker>
              {!isMobile && (
                <>
                  <LayoutControl
                    layout={preferences.layout}
                    locale={locale}
                    onChange={(layout) => setPreference('layout', layout)}
                  />
                  <ToggleButton
                    aria-label={message(locale, 'outline')}
                    isSelected={preferences.outlineOpen}
                    onChange={(selected) =>
                      setPreference('outlineOpen', selected)
                    }
                  >
                    <ViewList />
                  </ToggleButton>
                </>
              )}
              <ActionButton
                id="playground-commands-trigger"
                onPress={() =>
                  openDialog('commands', 'playground-commands-trigger')
                }
              >
                <Code />
                <ActionButtonText>
                  {message(locale, 'commands')}
                </ActionButtonText>
              </ActionButton>
              <ActionButton
                id="playground-guide-trigger"
                onPress={() => openDialog('guide', 'playground-guide-trigger')}
              >
                <HelpCircle />
                <ActionButtonText>{message(locale, 'guide')}</ActionButtonText>
              </ActionButton>
              <ActionButton onPress={share}>
                <Share />
                <ActionButtonText>{message(locale, 'share')}</ActionButtonText>
              </ActionButton>
              <ActionButton
                aria-label={message(locale, 'settings')}
                id="playground-settings-trigger"
                onPress={() =>
                  openDialog('settings', 'playground-settings-trigger')
                }
              >
                <Settings />
              </ActionButton>
              <ActionButton
                aria-label={message(locale, 'about')}
                id="playground-about-trigger"
                onPress={() => openDialog('about', 'playground-about-trigger')}
              >
                <InfoCircle />
              </ActionButton>
            </>
          )}
        </div>
      </header>
      <main
        className={workspaceStyle}
        data-preview-style={preferences.webPreview ? 'web' : 'book'}
      >
        {tabs.length === 1 ? (
          workspace
        ) : (
          <Tabs
            aria-label={message(locale, 'documents')}
            onSelectionChange={(key) => {
              stopCollaboration();
              setSelectedSample(null);
              setDocuments((current) => ({ ...current, active: Number(key) }));
              setEditorMountRevision((revision) => revision + 1);
            }}
            selectedKey={documents.active}
            styles={mobileTabsStyle}
          >
            <TabList>
              {tabs.map(({ id }) => (
                <Tab id={id} key={id}>
                  {formatMessage(locale, 'document', { number: id + 1 })}
                </Tab>
              ))}
            </TabList>
            {tabs.map(({ id }) => (
              <TabPanel id={id} key={id} styles={mobilePanelStyle}>
                <div className={mobilePanelContentStyle}>{workspace}</div>
              </TabPanel>
            ))}
          </Tabs>
        )}
      </main>
      <ActiveDialog
        adapter={commandAdapter}
        analysis={analysis}
        dialog={dialog}
        locale={locale}
        onDismiss={dismissDialog}
        onImport={(text) => {
          stopCollaboration();
          dismissDialog();
          setSelectedSample(null);
          setDocuments((current) => openDocument(current, text));
          setEditorMountRevision((revision) => revision + 1);
          setMobilePane('editor');
        }}
        onJump={jumpToRange}
        onRunCommand={(id) => {
          if (id !== COLLABORATE) return runCommand(id);
          setDialog(null);
          if (isMobile) setMobilePane('editor');
          if (preferences.layout === 'preview')
            setPreference('layout', 'split');
          collaboration.start();
        }}
        preferences={preferences}
        setPreference={setPreference}
        settingValues={settingValues}
        setSetting={setSetting}
      />
      <ToastContainer placement="bottom end" />
    </Provider>
  );
}

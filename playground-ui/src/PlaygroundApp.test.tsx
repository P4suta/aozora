import { ToastQueue } from '@react-spectrum/s2/Toast';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Mock } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlaygroundApp } from './PlaygroundApp';
import { encodeSourceHash } from './share';
import { loadPreferences } from './storage';
import type {
  EditorController,
  PlaygroundAdapter,
  PlaygroundAnalysis,
  PreviewController,
} from './types';

function result(
  source: string,
  diagnostics: PlaygroundAnalysis['diagnostics'] = [],
): PlaygroundAnalysis {
  return {
    html: `<p>${source}</p>`,
    diagnostics,
    outline: [
      {
        level: 1,
        text: 'Welcome',
        range: { start: 0, end: source.length },
      },
    ],
  };
}

interface FakeHarness {
  readonly analyze: Mock;
  readonly adapter: PlaygroundAdapter;
  readonly createEditor: Mock;
  readonly destroyEditor: Mock;
  readonly focus: Mock;
  readonly initialize: Mock;
  readonly revealRange: Mock;
  readonly runCommand: Mock;
  readonly setLocale: Mock;
  readonly setSetting: Mock;
}

function fakeHarness(options?: {
  readonly analyze?: PlaygroundAdapter['analyze'];
  readonly collaborate?: EditorController['collaborate'];
  readonly initialize?: () => Promise<void>;
}): FakeHarness {
  const destroyEditor = vi.fn();
  const focus = vi.fn();
  const initialize = vi.fn(options?.initialize ?? (async () => {}));
  const revealRange = vi.fn();
  const runCommand = vi.fn(() => true);
  const setLocale = vi.fn();
  const setSetting = vi.fn();
  const analyze = vi.fn(
    options?.analyze ??
      (async (source: string) => {
        const diagnostics = source.includes('warning')
          ? [
              {
                severity: 'warning' as const,
                message: { ja: '新しい警告', en: 'New warning' },
                range: { start: 0, end: 7 },
                code: 'fake::warning',
              },
            ]
          : [];
        return result(source, diagnostics);
      }),
  );
  const createEditor = vi.fn(
    (
      parent: HTMLElement,
      initialValue: string,
      onChange: (value: string) => void,
    ): EditorController => {
      const textarea = document.createElement('textarea');
      textarea.setAttribute('aria-label', 'Fake editor');
      textarea.value = initialValue;
      textarea.addEventListener('input', () => onChange(textarea.value));
      parent.append(textarea);
      return {
        collaborate: options?.collaborate,
        setValue(value: string) {
          textarea.value = value;
        },
        focus() {
          textarea.focus();
          focus();
        },
        revealRange,
        runCommand,
        setSetting,
        destroy() {
          destroyEditor();
          textarea.remove();
        },
      };
    },
  );

  return {
    analyze,
    createEditor,
    destroyEditor,
    focus,
    initialize,
    revealRange,
    runCommand,
    setLocale,
    setSetting,
    adapter: {
      product: {
        id: 'fake',
        name: 'Fake Writer',
        shortName: 'fake',
        description: { ja: '偽エンジン', en: 'Fake engine' },
        repositoryUrl: 'https://example.test/repository',
        engineVersion: '1.0.0',
      },
      samples: [
        {
          id: 'welcome',
          title: { ja: 'ようこそ', en: 'Welcome' },
          source: '# Welcome',
        },
        {
          id: 'second',
          title: { ja: '二つ目', en: 'Second' },
          source: '# Second',
        },
      ],
      guide: {
        title: { ja: 'ガイド', en: 'Guide' },
        introduction: { ja: '説明', en: 'Introduction' },
        sections: [
          {
            id: 'reference',
            title: { ja: '参照', en: 'Reference' },
            body: { ja: '本文', en: 'Body' },
            href: 'https://example.test/guide',
          },
        ],
      },
      commands: [
        {
          id: 'wrap',
          label: { ja: '囲む', en: 'Wrap' },
          shortcut: 'Ctrl+W',
        },
      ],
      settings: [
        {
          id: 'assist',
          label: { ja: '入力支援', en: 'Input assistance' },
          description: { ja: '入力を支援します。', en: 'Assists editing.' },
          defaultValue: true,
        },
      ],
      setLocale,
      initialize,
      analyze,
      createEditor,
      createPreview(parent): PreviewController {
        return {
          update(html) {
            parent.innerHTML = html;
          },
          destroy() {
            parent.replaceChildren();
          },
        };
      },
    },
  };
}

function selectNativeOption(label: string): void {
  const option = Array.from(document.querySelectorAll('option')).find(
    (candidate) => candidate.textContent === label,
  );
  if (!(option instanceof HTMLOptionElement)) {
    throw new Error(`Option not found: ${label}`);
  }
  const select = option.closest('select');
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error(`Select not found for option: ${label}`);
  }
  fireEvent.change(select, { target: { value: option.value } });
}

function controllableMatchMedia(initialWidth: number): {
  readonly matchMedia: (query: string) => MediaQueryList;
  readonly setWidth: (width: number) => Promise<void>;
} {
  let width = initialWidth;
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const matches = (query: string) => {
    const maximum = /max-width:\s*(\d+)px/.exec(query);
    return maximum ? width <= Number(maximum[1]) : false;
  };
  const matchMedia = (query: string): MediaQueryList => {
    const queryListeners =
      listeners.get(query) ?? new Set<EventListenerOrEventListenerObject>();
    listeners.set(query, queryListeners);
    return {
      get matches() {
        return matches(query);
      },
      media: query,
      onchange: null,
      addEventListener(_type, listener) {
        queryListeners.add(listener);
      },
      removeEventListener(_type, listener) {
        queryListeners.delete(listener);
      },
      addListener(listener) {
        queryListeners.add(listener as EventListener);
      },
      removeListener(listener) {
        queryListeners.delete(listener as EventListener);
      },
      dispatchEvent(event) {
        for (const listener of queryListeners) {
          if (typeof listener === 'function') listener(event);
          else listener.handleEvent(event);
        }
        return true;
      },
    };
  };
  return {
    matchMedia,
    async setWidth(nextWidth) {
      width = nextWidth;
      await act(async () => {
        for (const queryListeners of listeners.values()) {
          for (const listener of queryListeners) {
            const event = new Event('change');
            if (typeof listener === 'function') listener(event);
            else listener.handleEvent(event);
          }
        }
      });
    },
  };
}

it('keeps guest edits separate from imports and local drafts', async () => {
  const previous = location.href;
  const stored = localStorage.length;
  const harness = fakeHarness({ collaborate: vi.fn(async () => {}) });
  const postMessage = vi.fn();
  const read = vi.fn(async () => '作品');
  const archive = { url: 'https://example.test/work.zip', read };
  try {
    history.replaceState(null, '', '/#coedit-en');
    vi.stubGlobal('opener', { postMessage, closed: false });
    render(<PlaygroundApp adapter={{ ...harness.adapter, archive }} />);
    await screen.findByText('Only the host window saves edits.');
    expect(screen.queryByText('Open Aozora ZIP')).toBeNull();
    const editor = screen.getByLabelText('Fake editor');
    expect(editor).toHaveValue('');
    fireEvent.input(editor, { target: { value: 'guest text' } });
    fireEvent.click(screen.getByRole('button', { name: 'End collaboration' }));
    expect(await screen.findByText('guest text')).toBeVisible();
    await waitFor(() => expect(harness.destroyEditor).toHaveBeenCalledOnce());
    expect(localStorage.length).toBe(stored);
    expect(harness.analyze).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    const [[, origin, [port]]] = postMessage.mock.calls;
    expect(origin).toBe(location.origin);
    port.close();
  } finally {
    cleanup();
    vi.unstubAllGlobals();
    history.replaceState(null, '', previous);
  }
});

describe('shared PlaygroundApp', () => {
  beforeEach(() => {
    localStorage.clear();
    history.replaceState(null, '', '/');
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps the active draft when the browser refuses a new window', async () => {
    const collaborate = vi.fn();
    const harness = fakeHarness({ collaborate });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');
    fireEvent.input(editor, { target: { value: 'draft' } });
    fireEvent.keyDown(window, {
      key: 'P',
      code: 'KeyP',
      ctrlKey: true,
      shiftKey: true,
    });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Co-edit in a new window' }),
    );
    expect(open).toHaveBeenCalledWith(
      new URL('/#coedit-en', location.href),
      '_blank',
    );
    expect(
      await screen.findByText('Could not start collaboration.'),
    ).toBeVisible();
    expect(editor).toHaveValue('draft');
    expect(collaborate).not.toHaveBeenCalled();
  });

  it('runs through the adapter and executes a command from the keyboard palette', async () => {
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    expect(
      screen.getByRole('heading', { name: 'Fake Writer' }),
    ).toBeInTheDocument();
    await screen.findByLabelText('Fake editor');
    await waitFor(() =>
      expect(screen.getByText('# Welcome')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Preview only' }));
    expect(screen.getByLabelText('Fake editor')).not.toBeVisible();
    expect(harness.destroyEditor).not.toHaveBeenCalled();

    fireEvent.keyDown(window, {
      key: 'P',
      code: 'KeyP',
      ctrlKey: true,
      shiftKey: true,
    });
    const palette = await screen.findByRole('dialog', {
      name: 'Command palette',
    });
    expect(palette).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Wrap/ }));
    expect(screen.getByLabelText('Fake editor')).toBeVisible();
    await waitFor(() => {
      expect(harness.runCommand).toHaveBeenCalledWith('wrap');
      expect(harness.focus).toHaveBeenCalled();
    });
  });

  it('retains one editor across mobile tabs and breakpoint changes', async () => {
    const media = controllableMatchMedia(900);
    vi.stubGlobal('matchMedia', media.matchMedia);
    const user = userEvent.setup();
    const harness = fakeHarness();
    const view = render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');
    expect(harness.createEditor).toHaveBeenCalledTimes(1);

    editor.focus();
    await media.setWidth(320);
    await screen.findByRole('tab', { name: 'Editor' });
    expect(screen.getByLabelText('Fake editor')).toBe(editor);
    expect(editor).toHaveFocus();
    expect(
      document.querySelectorAll('[aria-label="Fake editor"]'),
    ).toHaveLength(1);

    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByLabelText('Fake editor')).toBe(editor);
    expect(editor.closest('[data-inert="true"]')).not.toBeNull();
    expect(harness.createEditor).toHaveBeenCalledTimes(1);
    expect(harness.destroyEditor).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: 'Editor' }));
    expect(screen.getByLabelText('Fake editor')).toBe(editor);
    expect(editor).toBeVisible();

    editor.focus();
    await media.setWidth(900);
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: 'Editor' })).toBeNull(),
    );
    expect(screen.getByLabelText('Fake editor')).toBe(editor);
    expect(editor).toHaveFocus();
    expect(harness.createEditor).toHaveBeenCalledTimes(1);
    expect(harness.destroyEditor).not.toHaveBeenCalled();

    await media.setWidth(320);
    await screen.findByRole('tab', { name: 'Editor' });
    expect(screen.getByLabelText('Fake editor')).toBe(editor);
    expect(editor).toHaveFocus();
    expect(harness.createEditor).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(harness.destroyEditor).toHaveBeenCalledTimes(1);
  });

  it('does not restore editor focus into a hidden desktop preview-only pane', async () => {
    const media = controllableMatchMedia(1_200);
    vi.stubGlobal('matchMedia', media.matchMedia);
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');

    fireEvent.click(screen.getByRole('radio', { name: 'Preview only' }));
    expect(editor.closest('[hidden]')).not.toBeNull();
    expect(editor.isConnected).toBe(true);

    await media.setWidth(320);
    await screen.findByRole('tab', { name: 'Editor' });
    editor.focus();
    harness.focus.mockClear();

    await media.setWidth(1_200);
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: 'Editor' })).toBeNull(),
    );
    expect(editor.closest('[hidden]')).not.toBeNull();
    expect(editor.isConnected).toBe(true);
    expect(harness.focus).not.toHaveBeenCalled();
  });

  it('does not restore editor focus into the inert mobile preview tab', async () => {
    const media = controllableMatchMedia(320);
    vi.stubGlobal('matchMedia', media.matchMedia);
    const user = userEvent.setup();
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');

    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(editor.closest('[data-inert="true"]')).not.toBeNull();

    await media.setWidth(900);
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: 'Preview' })).toBeNull(),
    );
    editor.focus();
    harness.focus.mockClear();

    await media.setWidth(320);
    await screen.findByRole('tab', { name: 'Preview', selected: true });
    expect(editor.closest('[data-inert="true"]')).not.toBeNull();
    expect(editor.isConnected).toBe(true);
    expect(harness.focus).not.toHaveBeenCalled();
  });

  it('destroys an editor that resolves after unmount exactly once', async () => {
    let resolveEditor!: (controller: EditorController) => void;
    const pendingEditor = new Promise<EditorController>((resolve) => {
      resolveEditor = resolve;
    });
    const destroy = vi.fn();
    const controller: EditorController = {
      setValue: vi.fn(),
      focus: vi.fn(),
      revealRange: vi.fn(),
      runCommand: vi.fn(() => true),
      setSetting: vi.fn(),
      destroy,
    };
    const harness = fakeHarness();
    const createEditor = vi.fn(() => pendingEditor);
    const adapter: PlaygroundAdapter = {
      ...harness.adapter,
      createEditor,
    };
    const view = render(<PlaygroundApp adapter={adapter} />);

    await waitFor(() => expect(createEditor).toHaveBeenCalledOnce());
    view.unmount();
    await act(async () => {
      resolveEditor(controller);
      await pendingEditor;
    });

    await waitFor(() => expect(destroy).toHaveBeenCalledOnce());
    await Promise.resolve();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('shows a retryable Spectrum alert and recovers after initialization fails', async () => {
    const initialize = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce();
    const harness = fakeHarness({ initialize });
    render(<PlaygroundApp adapter={harness.adapter} />);

    expect(
      await screen.findByText('WebAssembly failed to initialize.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByLabelText('Fake editor');
    expect(initialize).toHaveBeenCalledTimes(2);
  });

  it('turns a synchronous adapter initialization throw into a retryable failure', async () => {
    const initialize = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(() => {
        throw new Error('synchronous initialization failure');
      })
      .mockResolvedValueOnce();
    const harness = fakeHarness({ initialize });
    render(<PlaygroundApp adapter={harness.adapter} />);

    expect(
      await screen.findByText('WebAssembly failed to initialize.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByLabelText('Fake editor');
    expect(initialize).toHaveBeenCalledTimes(2);
  });

  it('shows a retryable alert and recovers when editor creation rejects', async () => {
    const harness = fakeHarness();
    const createEditor = vi
      .spyOn(harness.adapter, 'createEditor')
      .mockRejectedValueOnce(new Error('editor chunk failed'));
    render(<PlaygroundApp adapter={harness.adapter} />);

    expect(
      await screen.findByText('The editor failed to initialize.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByLabelText('Fake editor');
    expect(createEditor).toHaveBeenCalledTimes(2);
  });

  it('does not let a stale editor rejection destroy the current editor', async () => {
    const harness = fakeHarness();
    const first = Promise.withResolvers<EditorController>();
    const originalCreateEditor = harness.adapter.createEditor.bind(
      harness.adapter,
    );
    const createEditor = vi.fn(originalCreateEditor);
    createEditor.mockImplementationOnce(() => first.promise);
    const firstAdapter = { ...harness.adapter, createEditor };
    const replacementAdapter = { ...firstAdapter };
    const view = render(<PlaygroundApp adapter={firstAdapter} />);

    await waitFor(() => expect(createEditor).toHaveBeenCalledOnce());
    view.rerender(<PlaygroundApp adapter={replacementAdapter} />);
    await waitFor(() => expect(createEditor).toHaveBeenCalledTimes(2));
    await screen.findByLabelText('Fake editor');

    first.reject(new Error('stale editor chunk failed'));
    await first.promise.catch(() => {});
    await new Promise((resolve) => globalThis.setTimeout(resolve, 0));
    expect(createEditor).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Fake editor')).toBeInTheDocument();
    expect(harness.destroyEditor).not.toHaveBeenCalled();
  });

  it('does not allow an older asynchronous analysis to overwrite a newer edit', async () => {
    const pending: Array<{
      source: string;
      resolve: (analysis: PlaygroundAnalysis) => void;
    }> = [];
    const analyze: PlaygroundAdapter['analyze'] = (source) =>
      new Promise((resolve) => pending.push({ source, resolve }));
    const harness = fakeHarness({ analyze });
    render(<PlaygroundApp adapter={harness.adapter} />);

    const editor = await screen.findByLabelText('Fake editor');
    await waitFor(() => expect(pending).toHaveLength(1));
    fireEvent.input(editor, { target: { value: 'newer' } });
    await waitFor(() => expect(pending).toHaveLength(2));

    pending[1]!.resolve(result('newer'));
    await screen.findByText('newer');
    pending[0]!.resolve(result('older'));
    await Promise.resolve();
    expect(screen.getByText('newer')).toBeInTheDocument();
    expect(screen.queryByText('older')).not.toBeInTheDocument();
  });

  it('jumps from an expanded diagnostic to its UTF-16 editor range', async () => {
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);

    const editor = await screen.findByLabelText('Fake editor');
    await waitFor(() =>
      expect(screen.getByText('# Welcome')).toBeInTheDocument(),
    );
    fireEvent.input(editor, { target: { value: 'warning' } });
    const warning = await screen.findByRole('button', {
      name: /New warning/,
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Preview only' }));
    expect(screen.getByLabelText('Fake editor')).not.toBeVisible();
    fireEvent.click(warning);
    expect(screen.getByLabelText('Fake editor')).toBeVisible();
    await waitFor(() => {
      expect(harness.revealRange).toHaveBeenCalledWith({ start: 0, end: 7 });
      expect(harness.focus).toHaveBeenCalled();
    });
  });

  it('expands diagnostics only when a new warning or error appears', async () => {
    const analyze: PlaygroundAdapter['analyze'] = async (source) => {
      const diagnostics: PlaygroundAnalysis['diagnostics'] = [];
      if (source.includes('info')) {
        diagnostics.push({
          severity: 'info',
          message: { ja: '参考情報', en: 'Helpful context' },
          range: { start: 0, end: 1 },
          code: 'fake::info',
        });
      }
      if (source.includes('warning')) {
        diagnostics.push({
          severity: 'warning',
          message: { ja: '確認してください', en: 'Check input' },
          range: { start: 0, end: 1 },
          code: 'fake::warning',
        });
      }
      if (source.includes('error')) {
        diagnostics.push({
          severity: 'error',
          message: { ja: '壊れています', en: 'Broken input' },
          range: { start: 0, end: 1 },
          code: 'fake::error',
        });
      }
      return result(source, diagnostics);
    };
    const harness = fakeHarness({ analyze });
    render(<PlaygroundApp adapter={harness.adapter} />);

    const editor = await screen.findByLabelText('Fake editor');
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledTimes(1));

    fireEvent.input(editor, { target: { value: 'info' } });
    const informationOnly = await screen.findByRole('button', {
      name: 'Diagnostics (1)',
    });
    expect(informationOnly).toHaveAttribute('aria-expanded', 'false');

    fireEvent.input(editor, { target: { value: 'info warning' } });
    const newWarning = await screen.findByRole('button', {
      name: 'Diagnostics (2)',
    });
    await waitFor(() =>
      expect(newWarning).toHaveAttribute('aria-expanded', 'true'),
    );

    fireEvent.click(newWarning);
    expect(newWarning).toHaveAttribute('aria-expanded', 'false');
    fireEvent.input(editor, { target: { value: 'info warning unchanged' } });
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledTimes(4));
    expect(
      screen.getByRole('button', { name: 'Diagnostics (2)' }),
    ).toHaveAttribute('aria-expanded', 'false');

    fireEvent.input(editor, {
      target: { value: 'info warning unchanged error' },
    });
    const newError = await screen.findByRole('button', {
      name: 'Diagnostics (3)',
    });
    await waitFor(() =>
      expect(newError).toHaveAttribute('aria-expanded', 'true'),
    );
  });

  it('ignores moved diagnostic ranges but expands for another matching diagnostic', async () => {
    const analyze: PlaygroundAdapter['analyze'] = async (source) => {
      const diagnostics: PlaygroundAnalysis['diagnostics'] = [];
      if (source.includes('warning')) {
        diagnostics.push({
          severity: 'warning',
          message: { ja: '確認してください', en: 'Check input' },
          range: source.includes('shifted')
            ? { start: 4, end: 5 }
            : { start: 0, end: 1 },
          code: 'fake::warning',
        });
      }
      if (source.includes('duplicate')) {
        diagnostics.push({
          severity: 'warning',
          message: { ja: '確認してください', en: 'Check input' },
          range: { start: 8, end: 9 },
          code: 'fake::warning',
        });
      }
      return result(source, diagnostics);
    };
    const harness = fakeHarness({ analyze });
    render(<PlaygroundApp adapter={harness.adapter} />);

    const editor = await screen.findByLabelText('Fake editor');
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledOnce());
    fireEvent.input(editor, { target: { value: 'warning' } });
    const initialWarning = await screen.findByRole('button', {
      name: 'Diagnostics (1)',
    });
    await waitFor(() =>
      expect(initialWarning).toHaveAttribute('aria-expanded', 'true'),
    );
    fireEvent.click(initialWarning);

    fireEvent.input(editor, { target: { value: 'shifted warning' } });
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledTimes(3));
    expect(
      screen.getByRole('button', { name: 'Diagnostics (1)' }),
    ).toHaveAttribute('aria-expanded', 'false');

    fireEvent.input(editor, {
      target: { value: 'shifted warning duplicate' },
    });
    const duplicateWarning = await screen.findByRole('button', {
      name: 'Diagnostics (2)',
    });
    await waitFor(() =>
      expect(duplicateWarning).toHaveAttribute('aria-expanded', 'true'),
    );
  });

  it('labels every diagnostic severity for sighted and assistive users', async () => {
    const harness = fakeHarness({
      analyze: async (source) =>
        result(source, [
          {
            severity: 'error',
            message: { ja: '壊れています', en: 'Broken input' },
            range: { start: 0, end: 1 },
          },
          {
            severity: 'warning',
            message: { ja: '確認してください', en: 'Check input' },
            range: { start: 1, end: 2 },
          },
          {
            severity: 'info',
            message: { ja: '参考情報', en: 'Helpful context' },
            range: { start: 2, end: 3 },
          },
        ]),
    });
    render(<PlaygroundApp adapter={harness.adapter} />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Diagnostics (3)' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Error: Broken input' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Warning: Check input' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Information: Helpful context' }),
    ).toBeInTheDocument();
  });

  it('opens the outline, jumps to a heading, and destroys editor ownership', async () => {
    const harness = fakeHarness();
    const view = render(<PlaygroundApp adapter={harness.adapter} />);
    await screen.findByLabelText('Fake editor');
    await waitFor(() =>
      expect(screen.getByText('# Welcome')).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Outline' }));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Welcome, heading level 1',
      }),
    );
    expect(harness.revealRange).toHaveBeenCalledWith({
      start: 0,
      end: '# Welcome'.length,
    });
    view.unmount();
    expect(harness.destroyEditor).toHaveBeenCalledTimes(1);
  });

  it('switches documents before autosave without changing the URL', async () => {
    const user = userEvent.setup();
    render(<PlaygroundApp adapter={fakeHarness().adapter} />);
    const editor = await screen.findByLabelText('Fake editor');
    fireEvent.input(editor, { target: { value: 'unsaved' } });
    selectNativeOption('New document');
    const blank = await screen.findByLabelText('Fake editor');
    expect(blank).toHaveValue('');
    fireEvent.input(blank, { target: { value: 'another' } });
    await user.click(screen.getByRole('tab', { name: 'Document 1' }));
    expect(await screen.findByDisplayValue('unsaved')).toBeVisible();
    await user.click(screen.getByRole('tab', { name: 'Document 2' }));
    expect(await screen.findByDisplayValue('another')).toBeVisible();
    expect(location.hash).toBe('');
  });

  it('keeps the draft after a failed import and opens a successful retry separately', async () => {
    const user = userEvent.setup();
    const url = 'https://example.test/work.zip';
    const read = vi
      .fn(async () => '作品')
      .mockRejectedValueOnce(new Error('Invalid archive'));
    const adapter = { ...fakeHarness().adapter, archive: { url, read } };
    render(<PlaygroundApp adapter={adapter} />);
    const editor = await screen.findByLabelText('Fake editor');
    fireEvent.input(editor, { target: { value: 'unsaved' } });
    selectNativeOption('Open Aozora ZIP');
    const open = await screen.findByRole('button', {
      name: 'Open in a new document',
    });
    const field = screen.getByLabelText('Aozora Bunko ZIP URL');
    const official =
      'https://www.aozora.gr.jp/cards/000148/files/773_ruby_5968.zip';
    const download = { name: 'Download ZIP (opens a new tab)' };
    for (const value of [
      official.replace('https:', 'http:'),
      official.replace('.jp/', '.jp.example.org/'),
      official.replace('.jp/', '.jp@other.test/'),
      `${official}?draft`,
      `${official}#fragment`,
      official.replace('files/', 'files/../'),
    ]) {
      fireEvent.input(field, { target: { value } });
      expect(screen.queryByRole('link', download)).toBeNull();
      expect(open).toBeDisabled();
    }
    fireEvent.input(field, { target: { value: official } });
    const link = screen.getByRole('link', download);
    expect(link).toHaveAttribute('href', official);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(open).toBeDisabled();
    expect(read).not.toHaveBeenCalled();
    fireEvent.input(field, { target: { value: url } });
    await user.click(open);
    const dialog = screen.getByRole('dialog', { name: 'Open Aozora ZIP' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'text file',
    );
    expect(editor).toHaveValue('unsaved');
    await user.click(open);
    expect(read).toHaveBeenLastCalledWith(url, false);
    expect(await screen.findByDisplayValue('作品')).toBeVisible();
    await user.click(screen.getByRole('tab', { name: 'Document 1' }));
    expect(await screen.findByDisplayValue('unsaved')).toBeVisible();
    expect(location.hash).toBe('');
  });

  it('loads samples, opens help surfaces, and shares only on request', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', {
      language: 'en-US',
      clipboard: { writeText },
    });
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    await screen.findByLabelText('Fake editor');

    selectNativeOption('Second');
    await screen.findByText('# Second');
    expect(location.hash).toBe('');

    await user.click(screen.getByRole('button', { name: 'Guide' }));
    expect(
      await screen.findByRole('dialog', { name: 'Guide' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'https://example.test/guide' }),
    ).toHaveAttribute('href', 'https://example.test/guide');
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Guide' })).toBeNull(),
    );

    await user.click(
      screen.getByRole('button', { name: 'About this playground' }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'About this playground' }),
    ).toHaveTextContent('Engine: 1.0.0');
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'About this playground' }),
      ).toBeNull(),
    );

    await user.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(location.hash).toMatch(/^#src=/);
  });

  it('reports an invalid share URL with a localized Spectrum toast', async () => {
    history.replaceState(null, '', '/#src=not-valid');
    const negative = vi.spyOn(ToastQueue, 'negative');
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);

    await waitFor(() =>
      expect(negative).toHaveBeenCalledWith('The share URL could not be read.'),
    );
  });

  it('reports clipboard rejection without claiming that sharing succeeded', async () => {
    const writeText = vi.fn(async () => {
      throw new Error('clipboard denied');
    });
    vi.stubGlobal('navigator', {
      language: 'en-US',
      clipboard: { writeText },
    });
    const positive = vi.spyOn(ToastQueue, 'positive');
    const negative = vi.spyOn(ToastQueue, 'negative');
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    await screen.findByLabelText('Fake editor');

    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() =>
      expect(negative).toHaveBeenCalledWith(
        'The share link could not be copied.',
      ),
    );
    expect(positive).not.toHaveBeenCalledWith('Share link copied.');
  });

  it('rejects an overlong share URL before accessing the clipboard', async () => {
    let state = 0x12345678;
    const longSource = Array.from({ length: 8_000 }, () => {
      state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
      return String.fromCharCode(33 + (state % 94));
    }).join('');
    expect(encodeSourceHash(longSource).length).toBeGreaterThan(3_500);

    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', {
      language: 'en-US',
      clipboard: { writeText },
    });
    const negative = vi.spyOn(ToastQueue, 'negative');
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');

    fireEvent.input(editor, { target: { value: longSource } });
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() =>
      expect(negative).toHaveBeenCalledWith(
        'This draft is too long to create a reliable share link.',
      ),
    );
    expect(writeText).not.toHaveBeenCalled();
  });

  it('deduplicates repeated draft storage failure toasts', async () => {
    const negative = vi.spyOn(ToastQueue, 'negative');
    const readableStorage = globalThis.localStorage;
    vi.stubGlobal('localStorage', {
      getItem: readableStorage.getItem.bind(readableStorage),
      setItem() {
        throw new Error('storage denied');
      },
    });
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');

    await waitFor(() =>
      expect(negative).toHaveBeenCalledWith('The draft could not be saved.'),
    );
    await new Promise((resolve) => globalThis.setTimeout(resolve, 350));
    fireEvent.input(editor, { target: { value: 'another draft' } });
    await new Promise((resolve) => globalThis.setTimeout(resolve, 350));

    expect(
      negative.mock.calls.filter(
        ([text]) => text === 'The draft could not be saved.',
      ),
    ).toHaveLength(1);
  });

  it('flushes the latest draft when the page closes before the debounce', async () => {
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');

    fireEvent.input(editor, { target: { value: 'last unsaved edit' } });
    globalThis.dispatchEvent(new Event('pagehide'));

    expect(localStorage.getItem('aozora-playground:draft:v1:fake')).toBe(
      'last unsaved edit',
    );
  });

  it('updates theme, locale, title, and product editor settings', async () => {
    const user = userEvent.setup();
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledOnce());
    expect(document.title).toBe('Fake Writer — Fake engine');
    const initialLocaleUpdates = harness.setLocale.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    selectNativeOption('Dark');
    await waitFor(() =>
      expect(document.documentElement.dataset.colorScheme).toBe('dark'),
    );
    expect(harness.setLocale).toHaveBeenCalledTimes(initialLocaleUpdates);

    selectNativeOption('Japanese');
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ja');
      expect(document.title).toBe('Fake Writer — 偽エンジン');
      expect(harness.setLocale).toHaveBeenLastCalledWith('ja');
      expect(harness.setLocale).toHaveBeenCalledTimes(initialLocaleUpdates + 1);
      expect(harness.analyze).toHaveBeenCalledTimes(2);
    });
    expect(harness.destroyEditor).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Fake editor')).toBe(editor);

    await user.click(screen.getByRole('switch', { name: '入力支援' }));
    expect(harness.setSetting).toHaveBeenLastCalledWith('assist', false);
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '設定' })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: '設定' })).toHaveFocus();
    expect(loadPreferences()).toMatchObject({
      colorScheme: 'dark',
      locale: 'ja',
    });
  });

  it('does not override focus chosen after dismissing a dialog', async () => {
    const user = userEvent.setup();
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.keyboard('{Escape}');
    editor.focus();

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );
    await new Promise((resolve) => globalThis.setTimeout(resolve, 100));
    expect(editor).toHaveFocus();
  });

  it('closes a mobile outline before restoring editor focus', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }));
    const harness = fakeHarness();
    render(<PlaygroundApp adapter={harness.adapter} />);
    await screen.findByLabelText('Fake editor');
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledOnce());

    await user.click(screen.getByRole('button', { name: 'Outline' }));
    const dialog = await screen.findByRole('dialog', { name: 'Outline' });
    const listItem = within(dialog).getByRole('listitem');
    expect(listItem).toHaveAttribute('aria-level', '1');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Welcome, heading level 1',
      }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Outline' })).toBeNull();
      expect(harness.revealRange).toHaveBeenCalledWith({
        start: 0,
        end: '# Welcome'.length,
      });
      expect(harness.focus).toHaveBeenCalled();
    });
  });

  it('keeps the last successful preview visible when a later analysis fails', async () => {
    const analyze = vi.fn((source: string) => {
      if (source === 'broken') throw new Error('render failed');
      return Promise.resolve(result(source));
    });
    const harness = fakeHarness({ analyze });
    render(<PlaygroundApp adapter={harness.adapter} />);
    const editor = await screen.findByLabelText('Fake editor');
    await screen.findByText('# Welcome');

    fireEvent.input(editor, { target: { value: 'broken' } });
    expect(
      await screen.findByText('The preview could not be generated.'),
    ).toBeInTheDocument();
    expect(screen.getByText('# Welcome')).toBeInTheDocument();
  });
});

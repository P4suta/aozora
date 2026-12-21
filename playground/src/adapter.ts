import type {
  LocalizedText,
  PlaygroundAdapter,
  PlaygroundGuide,
  PlaygroundSample,
} from '@aozora/playground-ui';

import wasmPackage from '../../crates/aozora-wasm/pkg/package.json';
import type { EngineAwareEditorController } from './editor-controller';
import { setEditorLocale } from './i18n';
import { availableWriters } from './pandoc/commands';
import { createRetryableLoader } from './retryableLoader';
import { DEFAULT_SAMPLE_ID, readWork, SAMPLES, WORK_URL } from './samples';

type EngineModule = typeof import('./adapter-engine');
type EditorModule = typeof import('./editor-controller');

const REPOSITORY_URL = 'https://github.com/P4suta/aozora';

let engineReady = false;
const activeEditors = new Set<EngineAwareEditorController>();

const loadEngine = createRetryableLoader<EngineModule>(
  () => import('./adapter-engine'),
);
const loadEditor = createRetryableLoader<EditorModule>(
  () => import('./editor-controller'),
);

const sampleEnglishTitles: Readonly<Record<string, string>> = {
  ruby: 'Explicit ruby',
  'ruby-implicit': 'Implicit ruby',
  bouten: 'Emphasis dots',
  'ruby-bouten': 'Ruby and emphasis dots',
  indent: 'Indented block',
  gaiji: 'JIS X 0213 gaiji',
  'angle-quote': 'Double angle brackets',
  'page-break': 'Page break',
  heading: 'Large heading',
  tcy: 'Tate-chu-yoko',
  warichu: 'Inline note',
  keigakomi: 'Framed block',
  bousen: 'Underline',
  jitsuki: 'End alignment',
  'kitchen-sink': 'Mixed notation',
  'long-form': 'Long-form performance sample',
};

const samples: readonly PlaygroundSample[] = [
  ...SAMPLES.filter((sample) => sample.id === DEFAULT_SAMPLE_ID),
  ...SAMPLES.filter((sample) => sample.id !== DEFAULT_SAMPLE_ID),
].map((sample) => ({
  id: sample.id,
  title: {
    ja: `${sample.title} — ${sample.source}`,
    en: `${sampleEnglishTitles[sample.id] ?? sample.title} — ${sample.source}`,
  },
  source: sample.text,
}));

const guide: PlaygroundGuide = {
  title: {
    ja: '青空文庫記法ガイド',
    en: 'Aozora notation guide',
  },
  introduction: {
    ja: 'ルビ、傍点、外字、字下げなど、青空文庫の組版記法を入力できます。',
    en: 'Write Aozora Bunko typography including ruby, emphasis dots, gaiji, and indentation.',
  },
  sections: [
    {
      id: 'ruby',
      title: { ja: 'ルビ', en: 'Ruby' },
      body: {
        ja: '漢字の直後に読みを置くか、縦線で対象範囲を明示します。',
        en: 'Place a reading after kanji, or use a vertical bar to mark an explicit base.',
      },
      example: '悟浄《ごじょう》と｜雑司ヶ谷《ぞうしがや》',
    },
    {
      id: 'annotations',
      title: { ja: '注記', en: 'Annotations' },
      body: {
        ja: '［＃…］で傍点、字下げ、見出し、縦中横などの組版を指定します。',
        en: 'Use ［＃…］ annotations for emphasis, indentation, headings, tate-chu-yoko, and more.',
      },
      example: '明治33［＃「33」は縦中横］年',
    },
    {
      id: 'commands',
      title: { ja: '編集支援', en: 'Editing assistance' },
      body: {
        ja: '文字列を選択してコマンドを実行すると記法で囲めます。Ctrl/⌘+Shift+Pで検索できます。',
        en: 'Select text and run a command to wrap it in notation. Search commands with Ctrl/⌘+Shift+P.',
      },
    },
    {
      id: 'exports',
      title: { ja: '文書の保存', en: 'Save documents' },
      body: {
        ja: 'コマンドで LaTeX や EPUB を保存し、PDF は印刷画面で選びます。',
        en: 'Use commands to save LaTeX or EPUB files, or choose PDF in the print dialog.',
      },
    },
    {
      id: 'pandoc',
      title: { ja: 'Pandoc での変換', en: 'Local Pandoc conversion' },
      body: {
        ja: '「Pandoc 用に原文を保存」で保存し、端末で aozora と Pandoc を使って変換します。',
        en: 'Choose Save source for Pandoc and run the command locally with aozora and Pandoc installed.',
      },
      example: 'aozora pandoc --to html aozora.txt > book.html',
    },
    {
      id: 'official',
      title: { ja: '公式注記一覧', en: 'Official annotation list' },
      body: {
        ja: '全記法の詳細は青空文庫公式の注記一覧を参照してください。',
        en: 'See Aozora Bunko’s official annotation list for the complete notation reference.',
      },
      href: 'https://www.aozora.gr.jp/annotation/',
    },
    {
      id: 'pandoc-module',
      title: { ja: 'ブラウザーでの Pandoc 変換', en: 'Pandoc in the browser' },
      body: {
        ja: '公式の pandoc-3.15-wasm.zip を展開し、コマンドで pandoc.wasm を選んでから、再度コマンドを開いて保存形式を指定します。',
        en: 'Extract pandoc.wasm from pandoc-3.15-wasm.zip, load the file from the command palette, then reopen the palette to select an output format.',
      },
      href: 'https://github.com/jgm/pandoc/releases/tag/3.15',
    },
  ],
};

const commandLabels: Readonly<Record<string, LocalizedText>> = {
  'aozora.wrap.ruby': { ja: 'ルビ', en: 'Ruby' },
  'aozora.wrap.angleQuote': { ja: '二重山括弧', en: 'Double angle brackets' },
  'aozora.wrap.bouten': { ja: '傍点', en: 'Emphasis dots' },
  'aozora.wrap.kagikakko': { ja: '鉤括弧で囲む', en: 'Wrap in 「」' },
  'aozora.wrap.kikkou': { ja: '亀甲括弧で囲む', en: 'Wrap in 〔〕' },
  'aozora.wrap.chuki': { ja: '注記で囲む', en: 'Wrap in ［＃］' },
  'aozora.export.tex': { ja: 'LaTeX で保存', en: 'Save as LaTeX' },
  'aozora.export.epub': { ja: 'EPUB で保存', en: 'Save as EPUB' },
  'aozora.export.pdf': {
    ja: '文書を印刷または PDF で保存',
    en: 'Print document or save as PDF',
  },
  'aozora.export.txt': {
    ja: 'Pandoc 用に原文を保存',
    en: 'Save source for Pandoc',
  },
  'aozora.import.markdown': {
    ja: '選択した Markdown の見出しと強調を変換',
    en: 'Convert selected Markdown headings and emphasis',
  },
  'aozora.import.rst': {
    ja: '選択した reStructuredText（RST）の見出しと強調を変換',
    en: 'Convert selected reStructuredText (RST) headings and emphasis',
  },
};

const commandShortcuts: Readonly<Record<string, string>> = {
  'aozora.wrap.ruby': 'Ctrl/⌘+Alt+R',
  'aozora.wrap.angleQuote': 'Ctrl/⌘+Alt+Shift+R',
  'aozora.wrap.bouten': 'Ctrl/⌘+Alt+B',
};

export const aozoraPlaygroundAdapter: PlaygroundAdapter = {
  product: {
    id: 'aozora',
    name: 'Aozora Notation',
    shortName: 'aozora',
    description: {
      ja: '青空文庫記法の執筆・検証環境',
      en: 'Authoring and validation for Aozora Bunko notation',
    },
    repositoryUrl: REPOSITORY_URL,
    engineVersion: wasmPackage.version,
  },
  samples,
  archive: { url: WORK_URL, read: readWork },
  guide,
  get commands() {
    return [
      ...Object.entries(commandLabels)
        .filter(
          ([id]) =>
            id !== 'aozora.export.pdf' ||
            typeof globalThis.print === 'function',
        )
        .map(([id, label]) => ({
          id,
          label,
          ...(commandShortcuts[id] ? { shortcut: commandShortcuts[id] } : {}),
        })),
      ...availableWriters(),
    ];
  },
  settings: [
    {
      id: 'halfWidthConversion',
      shareKey: 'convert',
      label: {
        ja: '半角→全角の即時変換',
        en: 'Instant half-width → full-width',
      },
      description: {
        ja: '[ → ［、| → ｜などを入力時に変換します。',
        en: 'Convert characters such as [ → ［ and | → ｜ while typing.',
      },
      defaultValue: true,
    },
    {
      id: 'gaijiInlayHints',
      shareKey: 'inlay',
      label: { ja: '外字インレイヒント', en: 'Gaiji inlay hints' },
      description: {
        ja: '外字注記の後ろに解決された文字を表示します。',
        en: 'Show the resolved character after a gaiji annotation.',
      },
      defaultValue: true,
    },
  ],
  createEditorDuringInitialization: true,
  setLocale(locale) {
    setEditorLocale(locale);
    for (const editor of activeEditors) editor.refreshLocale();
  },
  async initialize() {
    const engine = await loadEngine();
    await engine.initializeEngine();
    engineReady = true;
    for (const editor of activeEditors) editor.enableEngineFeatures();
  },
  async analyze(source, context) {
    const engine = await loadEngine();
    return engine.analyze(source, context);
  },
  async createEditor(parent, initialValue, onChange) {
    const { createEditor } = await loadEditor();
    const editor = createEditor(parent, initialValue, onChange, engineReady);
    activeEditors.add(editor);
    return {
      ...editor,
      destroy() {
        activeEditors.delete(editor);
        editor.destroy();
      },
    };
  },
  createPreview(parent) {
    const root = document.createElement('div');
    root.className = 'aozora-notation';
    parent.replaceChildren(root);
    let previousHtml: string | null = null;
    return {
      update(html, direction) {
        root.classList.toggle('aozora-vertical', direction === 'vertical');
        if (html !== previousHtml) {
          root.innerHTML = html;
          previousHtml = html;
        }
      },
      destroy() {
        root.remove();
      },
    };
  },
};

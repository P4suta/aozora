export interface Sample {
  id: string;
  title: string;
  text: string;
  /** Provenance of the public-domain Aozora Bunko excerpt. */
  source: string;
}

/** Public-domain Aozora Bunko excerpts demonstrating notation features. */
export const SAMPLES: Sample[] = [
  {
    id: 'ruby',
    title: 'ルビ（明示）',
    text: '「先生｜雑司ヶ谷《ぞうしがや》の銀杏はもう散ってしまったでしょうか」',
    source: '夏目漱石『こころ』',
  },
  {
    id: 'ruby-implicit',
    title: '暗黙ルビ',
    text: '悟浄《ごじょう》の肉体はもはや疲れ切っていた。',
    source: '中島敦『悟浄出世』',
  },
  {
    id: 'bouten',
    title: '傍点',
    text: 'ふらんす［＃「ふらんす」に傍点］はあまりに遠し',
    source: '中島敦『十年』',
  },
  {
    id: 'ruby-bouten',
    title: 'ルビ＋傍点',
    text: '閑《しづか》さや岩にしみ入る［＃「しみ入る」に傍点］蝉の声',
    source: '芥川竜之介『芭蕉雑記』',
  },
  {
    id: 'indent',
    title: '字下げブロック',
    text: '［＃ここから２字下げ］\n花の頃を越えてかしこし馬に嫁\n［＃ここで字下げ終わり］',
    source: '夏目漱石『草枕』',
  },
  {
    id: 'gaiji',
    title: '外字（第3水準）',
    text: '美女、瞳を※［＃「目＋爭」、第3水準1-88-85］《みは》る。',
    source: '泉鏡花『海神別荘』',
  },
  {
    id: 'angle-quote',
    title: '二重山括弧',
    text: '≪風は冷気をつつんでゐる≫',
    source: '北条民雄『烙印をおされて』',
  },
  {
    id: 'page-break',
    title: '改ページ',
    text: '　マリヤンが聞いたら何というだろうか？\n［＃改ページ］\n　　　風物抄',
    source: '中島敦『環礁』',
  },
  {
    id: 'heading',
    title: '大見出し',
    text: '［＃ここから大見出し］\n夢と現実\n［＃ここで大見出し終わり］',
    source: '与謝野晶子『晶子詩篇全集』',
  },
  {
    id: 'tcy',
    title: '縦中横',
    text: '（10［＃「10」は縦中横］）「かいともし、とうよ」',
    source: '佐藤春夫『現代語訳 徒然草』',
  },
  {
    id: 'warichu',
    title: '割り注',
    text: '一、乳油［＃割り注］洋名バタ［＃割り注終わり］',
    source: '福沢諭吉『肉食之説』',
  },
  {
    id: 'keigakomi',
    title: '罫囲み',
    text: '［＃ここから罫囲み］\n　今夜、ほうせきをもらいに行く。いくら用心しても、だめだよ。二十めんそう\n［＃ここで罫囲み終わり］',
    source: '江戸川乱歩『ふしぎな人』',
  },
  {
    id: 'bousen',
    title: '傍線',
    text: '虚子ハ男子ヲ挙ゲタ。僕ガ年尾［＃「年尾」に傍線］トツケテヤッタ。',
    source: '夏目漱石『吾輩は猫である』中篇自序',
  },
  {
    id: 'jitsuki',
    title: '地付き',
    text: '［＃地付き］――Ｊ・Ｂ・ステェア「サモア地誌」――',
    source: '中島敦『光と風と夢』',
  },
  {
    id: 'kitchen-sink',
    title: '全部のせ',
    text: '［＃２字下げ］お猿［＃「お猿」は中見出し］\n\nお猿が出て来た、\n負はれて出て来た。\nお目をぱちくり［＃「ぱちくり」に傍点］、\n赤ん坊《ぼ》のお猿。',
    source: '与謝野晶子『晶子詩篇全集拾遺』',
  },
  {
    id: 'long-form',
    title: '長文（山月記・性能計測向け）',
    text: `［＃ここから大見出し］
山月記
［＃ここで大見出し終わり］

　隴西《ろうさい》の李徴《りちょう》は博学｜才穎《さいえい》、天宝の末年、若くして名を虎榜《こぼう》に連ね、ついで江南尉《こうなんい》に補せられたが、性、狷介《けんかい》、自《みずか》ら恃《たの》むところ頗《すこぶ》る厚く、賤吏《せんり》に甘んずるを潔《いさぎよ》しとしなかった。

　いくばくもなく官を退いた後は、故山、虢略《かくりゃく》に帰臥《きが》し、人と交を絶って、ひたすら詩作に耽《ふけ》った。

［＃ここから2字下げ］
　下吏となって長く膝を屈するよりは、詩家としての名を死後百年に遺《のこ》そうとしたのである。
［＃ここで字下げ終わり］

　しかし、文名は容易に揚《あが》らず、生活は日を逐《お》うて苦しくなる。李徴はようやく｜焦躁《しょうそう》に駆られて来た［＃「焦躁」に傍点］。`,
    source: '中島敦『山月記』',
  },
];

export const DEFAULT_SAMPLE_ID = 'angle-quote';

export const WORK_BYTE_LIMIT = 2 * 1024 * 1024;
export const WORK_URL =
  'https://www.aozora.gr.jp/cards/000363/files/56656_ruby_74439.zip';
const ZIP_CHUNK = 2048;

async function readAsset(response: Response): Promise<Uint8Array> {
  if (!response.ok || !response.body) throw new Error('Missing work');
  const reader = response.body.getReader();
  const bytes = new Uint8Array(WORK_BYTE_LIMIT);
  let offset = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return bytes.subarray(0, offset);
    if (offset + value.length > bytes.length) {
      await reader.cancel();
      throw new Error('Archive too large');
    }
    bytes.set(value, offset);
    offset += value.length;
  }
}

export async function readWork(
  input: string | File,
  chapter = false,
  get: (asset: URL, options: RequestInit) => Promise<Response> = fetch,
): Promise<string> {
  if (typeof input !== 'string') {
    if (input.size > WORK_BYTE_LIMIT) throw new Error('Archive too large');
    return decodeWork(new Uint8Array(await input.arrayBuffer()));
  }
  if (input !== WORK_URL) throw new Error('Unknown work');
  const asset = new URL(
    '../../spec/aozora/fixtures/56656/input.zip',
    import.meta.url,
  );
  const response = await get(asset, {
    credentials: 'omit',
    mode: 'same-origin',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  const text = await decodeWork(await readAsset(response));
  if (!chapter) return text;
  const end = text.indexOf('［＃７字下げ］二［＃「二」は中見出し］');
  if (end < 0) throw new Error('Missing chapter');
  return text.slice(0, end);
}

export async function decodeWork(bytes: Uint8Array): Promise<string> {
  if (bytes.length > WORK_BYTE_LIMIT) throw new Error('Archive too large');
  const { Unzip, UnzipInflate, unzipSync } = await import('fflate');
  const directory = new Map<string, number>();
  unzipSync(bytes, {
    filter({ name, originalSize }) {
      if (directory.size >= 64 || directory.has(name)) {
        throw new Error('Too many entries or duplicate names');
      }
      directory.set(name, originalSize);
      return false;
    },
  });
  const decoder = new TextDecoder('shift_jis', { fatal: true });
  const pieces: string[] = [];
  let size = 0;
  let found = false;
  let complete = false;
  const archive = new Unzip((file) => {
    const expectedSize = directory.get(file.name);
    if (expectedSize === undefined) throw new Error('Unknown entry');
    directory.delete(file.name);
    if (!/\.txt$/iu.test(file.name)) return;
    if (found) throw new Error('Multiple text files');
    found = true;
    if (
      expectedSize > WORK_BYTE_LIMIT ||
      (file.originalSize ?? 0) > WORK_BYTE_LIMIT
    ) {
      throw new Error('Text too large');
    }
    file.ondata = (error, chunk, final) => {
      if (error) throw error;
      size += chunk.length;
      if (size > expectedSize || (final && size !== expectedSize)) {
        throw new Error('Unexpected text size');
      }
      pieces.push(decoder.decode(chunk, { stream: !final }));
      complete = final;
    };
    file.start();
  });
  archive.register(UnzipInflate);
  for (let offset = 0; offset < bytes.length; offset += ZIP_CHUNK) {
    const end = offset + ZIP_CHUNK;
    archive.push(bytes.subarray(offset, end), end >= bytes.length);
  }
  if (directory.size || !complete || !size) {
    throw new Error('Missing or incomplete text');
  }
  return pieces.join('');
}

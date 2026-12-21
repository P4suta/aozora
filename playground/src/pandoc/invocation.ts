import {
  File,
  OpenFile,
  PreopenDirectory,
  WASI,
} from '@bjorn3/browser_wasi_shim';

const encoder = new TextEncoder();

export function writerFiles(html: string) {
  return new Map<string, File>([
    ['stdin', new File(encoder.encode(html), { readonly: true })],
    ['stdout', new File([])],
    ['stderr', new File([])],
    ['warnings', new File([])],
    ['book', new File([])],
  ]);
}

interface Pandoc {
  memory: WebAssembly.Memory;
  __wasm_call_ctors(): void;
  malloc(bytes: number): number;
  hs_init_with_rtsopts(argc: number, argv: number): void;
  convert(options: number, length: number): void;
}

export async function runWriter(
  module: WebAssembly.Module,
  html: string,
  to: string,
) {
  const files = writerFiles(html);
  const args = ['pandoc.wasm', '+RTS', '-H64m', '-RTS'];
  const wasi = new WASI(
    args,
    [],
    [
      new OpenFile(new File([], { readonly: true })),
      new OpenFile(new File([])),
      new OpenFile(new File([])),
      new PreopenDirectory('/', files),
    ],
    { debug: false },
  );
  const instance = (await WebAssembly.instantiate(module, {
    wasi_snapshot_preview1: wasi.wasiImport,
  })) as WebAssembly.Instance & { exports: Pandoc };
  wasi.initialize(instance);
  const program = instance.exports;
  program.__wasm_call_ctors();
  function write(bytes: Uint8Array) {
    const start = program.malloc(bytes.length);
    new Uint8Array(program.memory.buffer, start, bytes.length).set(bytes);
    return start;
  }
  function words(values: number[]) {
    const data = new ArrayBuffer(values.length * 4);
    const view = new DataView(data);
    for (const [i, value] of values.entries())
      view.setUint32(i * 4, value, true);
    return write(new Uint8Array(data));
  }
  const addresses = args.map((arg) => write(encoder.encode(`${arg}\0`)));
  program.hs_init_with_rtsopts(
    words([args.length]),
    words([words([...addresses, 0])]),
  );
  const options = encoder.encode(
    JSON.stringify({ from: 'html', to, 'output-file': 'book' }),
  );
  program.convert(write(options), options.length);
  const book = files.get('book')?.data;
  if (!book?.length || files.get('stderr')?.data.length)
    throw new Error('Pandoc conversion failed');
  return new Blob([new Uint8Array(book)]);
}

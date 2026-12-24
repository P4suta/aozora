# aozora

A parser for **青空文庫記法** (Aozora Bunko notation). Reads Shift_JIS or
UTF-8; emits HTML, JSON, or canonical source.

```rust
use aozora::parse;

let doc = parse("｜青梅《おうめ》").expect("source fits parser limits");
let snapshot = doc.snapshot();

let html = snapshot.to_html();
let diagnostics = snapshot.diagnostics();
```

Depend on this crate alone for parsing, diagnostics, rendering, and incremental
editing.

## Documentation

- [API reference](https://docs.rs/aozora) — including which features gate what
- [Examples](https://github.com/34dipity/aozora/tree/main/crates/aozora/examples)
- [Notation specification](https://34dipity.github.io/aozora-notation-spec/)
- [Playground](https://34dipity.github.io/aozora/playground/) — try it in the browser

See the [project contacts](https://github.com/34dipity/aozora#contact) for bug reports, feature requests, and private inquiries.

## License

Apache-2.0 OR MIT, at your option.

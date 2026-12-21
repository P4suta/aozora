#![expect(
    clippy::expect_used,
    reason = "the sanitize-stage size cap makes normalized offsets fit u32"
)]

//! Records classified nodes and their positions in owned [`LexOutput`].

use core::mem::discriminant;

const ESTIMATED_SPANS_PER_CONTAINER: usize = 40;
use core::ops::Range;
use std::sync::Arc;

use crate::pipeline::lexer::{
    BLOCK_CLOSE_SENTINEL, BLOCK_LEAF_SENTINEL, BLOCK_OPEN_SENTINEL, ClassifiedSpan,
    INLINE_SENTINEL, SpanKind,
};
use crate::pipeline::state_machine::Pipeline;
use crate::spec::{Diagnostic, NormalizedOffset, Span};
use crate::syntax::ast::{ContainerPair, LexOutput, Node, NodeRef, RegionOutput, SourceNode};
use crate::syntax::{DirectiveKind, LineFormat, RegionClose, RegionFormat};

#[must_use]
pub(crate) fn lex(source: &str) -> LexOutput {
    Pipeline::run_to_completion(source)
}

pub(crate) fn lex_shared(
    source: Arc<str>,
    fits: impl FnOnce(usize) -> bool,
) -> Result<LexOutput, usize> {
    let sanitized = Pipeline::new(source).sanitize();
    let len = sanitized.sanitized_text().len();
    if !fits(len) {
        return Err(len);
    }
    Ok(sanitized.tokenize().pair().build())
}

pub(crate) fn lex_region(source: &str, range: Range<usize>) -> Option<RegionOutput> {
    Pipeline::run_region(source, range)
}

#[derive(Debug, Default)]
pub(crate) struct Recorder {
    pub(crate) source_nodes: Vec<SourceNode>,
}

impl Recorder {
    fn with_capacity(hint: usize) -> Self {
        Self {
            source_nodes: Vec::with_capacity(hint),
        }
    }

    fn push(&mut self, pos: u32, source_span: Span, nref: NodeRef) {
        self.source_nodes.push(SourceNode {
            source_span,
            normalized_offset: NormalizedOffset::new(pos),
            node: nref,
        });
    }

    fn record_inline(&mut self, pos: u32, source_span: Span, node: Node) {
        self.push(pos, source_span, NodeRef::Inline(node));
    }

    fn record_block_leaf(&mut self, pos: u32, source_span: Span, node: Node) {
        self.push(pos, source_span, NodeRef::BlockLeaf(node));
    }

    fn record_block_open(&mut self, pos: u32, source_span: Span, region: RegionFormat) {
        self.push(pos, source_span, NodeRef::BlockOpen(region));
    }

    fn record_block_close(&mut self, pos: u32, source_span: Span, close: RegionClose) {
        self.push(pos, source_span, NodeRef::BlockClose(close));
    }
}

#[derive(Debug)]
pub(crate) struct Normalizer<'src> {
    pub(crate) out: String,
    source: &'src str,
    pub(crate) recorder: Recorder,
    open_stack: Vec<(NormalizedOffset, RegionFormat)>,
    pub(crate) container_pairs: Vec<ContainerPair>,
    pub(crate) diagnostics: Vec<Diagnostic>,
    pending_single_line: Option<&'static str>,
    warichu_depth: u32,
}

impl<'src> Normalizer<'src> {
    pub(crate) fn new(source: &'src str, span_capacity_hint: usize) -> Self {
        Self {
            out: String::with_capacity(source.len()),
            source,
            recorder: Recorder::with_capacity(span_capacity_hint),
            open_stack: Vec::with_capacity(span_capacity_hint / ESTIMATED_SPANS_PER_CONTAINER),
            container_pairs: Vec::with_capacity(span_capacity_hint / ESTIMATED_SPANS_PER_CONTAINER),
            diagnostics: Vec::new(),
            pending_single_line: None,
            warichu_depth: 0,
        }
    }

    fn current_pos(&self) -> u32 {
        u32::try_from(self.out.len()).expect("normalized fits u32 per sanitize-stage cap")
    }

    pub(crate) fn emit(&mut self, span: &ClassifiedSpan) {
        match &span.kind {
            SpanKind::Plain => {
                self.out.push_str(span.source_span.slice(self.source));
            }
            SpanKind::Newline => {
                self.out.push('\n');
                self.pending_single_line = None;
            }
            SpanKind::Aozora(node) => {
                self.track_single_line_break(*node, span.source_span);
                if is_standalone_block_for_render(*node) {
                    self.out.push_str("\n\n");
                    let pos = self.current_pos();
                    self.out.push(BLOCK_LEAF_SENTINEL);
                    self.out.push_str("\n\n");
                    self.recorder
                        .record_block_leaf(pos, span.source_span, *node);
                } else {
                    let pos = self.current_pos();
                    self.out.push(INLINE_SENTINEL);
                    self.recorder.record_inline(pos, span.source_span, *node);
                }
            }
            SpanKind::BlockOpen(container) => {
                let inline = container.is_inline();
                if !inline {
                    self.out.push_str("\n\n");
                }
                let pos = self.current_pos();
                self.out.push(BLOCK_OPEN_SENTINEL);
                if !inline {
                    self.out.push_str("\n\n");
                }
                self.recorder
                    .record_block_open(pos, span.source_span, *container);
                self.open_stack
                    .push((NormalizedOffset::new(pos), *container));
            }
            SpanKind::BlockClose(close) => {
                let inline = close.is_inline();
                if !inline {
                    self.out.push_str("\n\n");
                }
                let pos = self.current_pos();
                self.out.push(BLOCK_CLOSE_SENTINEL);
                if !inline {
                    self.out.push_str("\n\n");
                }
                self.recorder
                    .record_block_close(pos, span.source_span, *close);
                if let Some((open_pos, open_kind)) = self.open_stack.pop() {
                    self.push_container_mismatch(open_kind, *close, span.source_span);
                    self.container_pairs.push(ContainerPair {
                        kind: open_kind,
                        open: open_pos,
                        close: NormalizedOffset::new(pos),
                    });
                }
            }
        }
    }

    fn push_container_mismatch(&mut self, open: RegionFormat, close: RegionClose, span: Span) {
        let expected = RegionClose::of(open);
        if discriminant(&expected) != discriminant(&close) {
            self.diagnostics
                .push(Diagnostic::mismatched_container_close(
                    span,
                    open.kind_str(),
                    close.kind_str(),
                ));
        } else if let (
            RegionClose::Bouten {
                kind: open_kind, ..
            },
            RegionClose::Bouten {
                kind: close_kind, ..
            },
        ) = (expected, close)
            && open_kind.is_line() != close_kind.is_line()
        {
            self.diagnostics
                .push(Diagnostic::mismatched_bouten_container(
                    span,
                    open_kind.family_str(),
                    close_kind.family_str(),
                ));
        }
    }

    fn track_single_line_break(&mut self, node: Node, break_span: Span) {
        match node {
            Node::Line(LineFormat::Indent { .. }) => {
                self.pending_single_line = Some("indent");
            }
            Node::Line(LineFormat::AlignEnd { .. }) => {
                self.pending_single_line = Some("align-end");
            }
            Node::Line(LineFormat::Center { .. }) => {
                self.pending_single_line = Some("center");
            }
            Node::Line(LineFormat::Gothic) => {
                self.pending_single_line = Some("line-gothic");
            }
            Node::Directive(ann) => match ann.kind {
                DirectiveKind::WarichuOpen => self.warichu_depth += 1,
                DirectiveKind::WarichuClose => {
                    self.warichu_depth = self.warichu_depth.saturating_sub(1);
                }
                _ => {}
            },
            Node::PageBreak | Node::SectionBreak(_) => {
                if let Some(container) = self.pending_single_line.take() {
                    self.diagnostics
                        .push(Diagnostic::break_in_single_line_container(
                            break_span, container,
                        ));
                } else if self.warichu_depth > 0 {
                    self.diagnostics
                        .push(Diagnostic::break_in_single_line_container(
                            break_span, "warichu",
                        ));
                }
            }
            _ => {}
        }
    }
}

fn is_standalone_block_for_render(node: Node) -> bool {
    matches!(
        node,
        Node::PageBreak
            | Node::SectionBreak(_)
            | Node::BodyEnd
            | Node::Heading(_)
            | Node::Illustration(_)
    )
}

const _: fn() = || {
    fn assert_copy<T: Copy>() {}
    assert_copy::<(u32, RegionFormat)>();
    assert_copy::<RegionClose>();
};

#[cfg(test)]
mod tests {
    use super::*;
    use crate::spec::{NormalizedOffset, Sentinel};
    use crate::syntax::ast::{Content, Directive, StrId};
    use crate::syntax::{BoutenKind, BoutenPosition, IndentBlock};

    #[test]
    fn recorder_with_capacity_preallocates_source_nodes() {
        let r = Recorder::with_capacity(64);
        assert!(
            r.source_nodes.capacity() >= 64,
            "source_nodes should be preallocated to the hint, got {}",
            r.source_nodes.capacity()
        );
    }

    #[test]
    fn track_single_line_break_sets_family_tag_per_line_format() {
        let cases: &[(Node, &'static str)] = &[
            (
                Node::Line(LineFormat::Indent {
                    amount: 1,
                    end_offset: None,
                }),
                "indent",
            ),
            (Node::Line(LineFormat::AlignEnd { offset: 0 }), "align-end"),
            (Node::Line(LineFormat::Center { page: false }), "center"),
            (Node::Line(LineFormat::Gothic), "line-gothic"),
        ];
        for &(node, expected) in cases {
            let mut norm = Normalizer::new("", 0);
            norm.track_single_line_break(node, Span::new(0, 0));
            assert_eq!(
                norm.pending_single_line,
                Some(expected),
                "node {node:?} should flag single-line family {expected}"
            );
        }
    }

    #[test]
    fn track_single_line_break_warichu_close_decrements_depth() {
        let mut norm = Normalizer::new("", 0);
        let open = Node::Directive(Directive {
            raw: StrId(0),
            kind: DirectiveKind::WarichuOpen,
        });
        let close = Node::Directive(Directive {
            raw: StrId(0),
            kind: DirectiveKind::WarichuClose,
        });
        norm.track_single_line_break(open, Span::new(0, 0));
        assert_eq!(norm.warichu_depth, 1, "open should increment warichu depth");
        norm.track_single_line_break(close, Span::new(0, 0));
        assert_eq!(
            norm.warichu_depth, 0,
            "close should decrement warichu depth back to zero"
        );
    }

    #[test]
    fn page_break_reports_and_clears_single_line_state() {
        let mut norm = Normalizer::new("", 0);
        norm.pending_single_line = Some("indent");
        norm.track_single_line_break(Node::PageBreak, Span::new(0, 1));

        assert!(norm.pending_single_line.is_none());
        assert!(matches!(
            norm.diagnostics.as_slice(),
            [Diagnostic::BreakInSingleLineContainer {
                container: "indent",
                ..
            }]
        ));
    }

    #[test]
    fn page_break_reports_open_warichu_only() {
        let mut open = Normalizer::new("", 0);
        open.warichu_depth = 1;
        open.track_single_line_break(Node::PageBreak, Span::new(0, 1));
        assert!(matches!(
            open.diagnostics.as_slice(),
            [Diagnostic::BreakInSingleLineContainer {
                container: "warichu",
                ..
            }]
        ));

        let mut outside = Normalizer::new("", 0);
        outside.track_single_line_break(Node::PageBreak, Span::new(0, 1));
        assert!(outside.diagnostics.is_empty());
    }

    #[test]
    fn lex_materialises_ruby_resolving_back_to_source_text() {
        let src = "｜青梅《おうめ》";
        let owned = lex(src);

        let Some((pos, _)) = owned.registry.iter_kind(Sentinel::Inline).next() else {
            panic!("expected one inline entry");
        };
        let Some(hit) = owned.registry.node_at(NormalizedOffset::new(pos)) else {
            panic!("expected an owned registry hit");
        };
        let NodeRef::Inline(Node::Ruby(r)) = hit else {
            panic!("expected an owned inline ruby, got {hit:?}");
        };
        let base = owned.store.resolve_content_range(r.base);
        let reading = owned.store.resolve_content_range(r.reading);
        let Content::Plain(base_id) = base[0] else {
            panic!("expected a plain ruby base");
        };
        let Content::Plain(reading_id) = reading[0] else {
            panic!("expected a plain ruby reading");
        };
        assert_eq!(owned.store.resolve_str(base_id), "青梅");
        assert_eq!(owned.store.resolve_str(reading_id), "おうめ");
    }

    #[test]
    fn empty_source_round_trips() {
        let out = lex("");
        assert_eq!(out.normalized, "");
        assert!(out.registry.is_empty());
        assert!(out.diagnostics.is_empty());
        assert!(out.sanitized.is_empty());
    }

    #[test]
    fn plain_text_passes_through_unchanged() {
        let out = lex("hello, world");
        assert_eq!(out.normalized, "hello, world");
        assert!(out.registry.is_empty());
        assert!(out.diagnostics.is_empty());
    }

    #[test]
    fn explicit_ruby_lands_in_inline_registry() {
        let out = lex("｜青梅《おうめ》");
        assert_eq!(out.registry.count_kind(Sentinel::Inline), 1);
        let (pos, nr) = out
            .registry
            .iter_kind(Sentinel::Inline)
            .next()
            .expect("one entry");
        assert!(out.normalized.as_bytes()[pos as usize..].starts_with(&[0xEE, 0x80, 0x81]));
        let NodeRef::Inline(node) = nr else {
            panic!("expected NodeRef::Inline, got {nr:?}");
        };
        assert!(matches!(node, Node::Ruby(_)));
    }

    #[test]
    fn page_break_lands_in_block_leaf_registry() {
        let out = lex("text［＃改ページ］more");
        assert_eq!(out.registry.count_kind(Sentinel::BlockLeaf), 1);
        let (_pos, nr) = out
            .registry
            .iter_kind(Sentinel::BlockLeaf)
            .next()
            .expect("one entry");
        let NodeRef::BlockLeaf(node) = nr else {
            panic!("expected NodeRef::BlockLeaf, got {nr:?}");
        };
        assert!(matches!(node, Node::PageBreak));
    }

    #[test]
    fn paired_container_lands_in_open_close_registries() {
        let out = lex("［＃ここから2字下げ］\nbody\n［＃ここで字下げ終わり］");
        assert_eq!(out.registry.count_kind(Sentinel::BlockOpen), 1);
        assert_eq!(out.registry.count_kind(Sentinel::BlockClose), 1);
        let (_, nr) = out.registry.iter_kind(Sentinel::BlockOpen).next().unwrap();
        let NodeRef::BlockOpen(kind) = nr else {
            panic!("expected NodeRef::BlockOpen, got {nr:?}");
        };
        assert!(matches!(
            kind,
            RegionFormat::Indent(IndentBlock { amount: 2, .. })
        ));
    }

    #[test]
    fn container_close_mismatch_requires_different_families() {
        let span = Span::new(0, 1);

        let mut matching = Normalizer::new("", 0);
        matching.push_container_mismatch(
            RegionFormat::Bold { padded: true },
            RegionClose::Bold { padded: true },
            span,
        );
        assert!(matching.diagnostics.is_empty());

        let mut mismatching = Normalizer::new("", 0);
        mismatching.push_container_mismatch(
            RegionFormat::Bold { padded: true },
            RegionClose::Italic { padded: true },
            span,
        );
        assert!(matches!(
            mismatching.diagnostics.as_slice(),
            [Diagnostic::MismatchedContainerClose { .. }]
        ));
    }

    #[test]
    fn bouten_close_mismatch_requires_different_mark_families() {
        let span = Span::new(0, 1);
        let open = RegionFormat::Bouten {
            kind: BoutenKind::Goma,
            position: BoutenPosition::Right,
        };

        let mut matching = Normalizer::new("", 0);
        matching.push_container_mismatch(
            open,
            RegionClose::Bouten {
                kind: BoutenKind::WhiteSesame,
                position: BoutenPosition::Right,
            },
            span,
        );
        assert!(matching.diagnostics.is_empty());

        let mut mismatching = Normalizer::new("", 0);
        mismatching.push_container_mismatch(
            open,
            RegionClose::Bouten {
                kind: BoutenKind::UnderLine,
                position: BoutenPosition::Right,
            },
            span,
        );
        assert!(matches!(
            mismatching.diagnostics.as_slice(),
            [Diagnostic::MismatchedBoutenContainer { .. }]
        ));
    }

    #[test]
    fn diagnostics_carry_through_to_output() {
        let out = lex("source has \u{E001} reserved sentinel");
        assert!(
            out.diagnostics
                .iter()
                .any(|d| matches!(d, Diagnostic::SourceContainsPua { .. })),
            "expected SourceContainsPua, got {:?}",
            out.diagnostics
        );
    }

    #[test]
    fn sanitized_len_equals_input_for_plain_text() {
        let input = "plain text\nwith newline";
        let out = lex(input);
        assert_eq!(out.sanitized.len(), input.len());
    }

    #[test]
    fn container_kind_indent_amount_preserved() {
        let out = lex("［＃ここから3字下げ］\ntext\n［＃ここで字下げ終わり］");
        let (_, nr) = out.registry.iter_kind(Sentinel::BlockOpen).next().unwrap();
        let NodeRef::BlockOpen(kind) = nr else {
            panic!("expected NodeRef::BlockOpen, got {nr:?}");
        };
        match kind {
            RegionFormat::Indent(IndentBlock { amount, .. }) => assert_eq!(amount, 3),
            other => panic!("expected Indent {{ amount: 3 }}, got {other:?}"),
        }
    }

    #[test]
    fn dense_corpus_paragraph_lands_expected_pieces() {
        let src = "明治の頃｜青梅《おうめ》街道沿いに、※［＃「木＋吶のつくり」、第3水準1-85-54］\n\
                   なる珍しき木が立つ。［＃ここから2字下げ］\n\
                   その下で人々は語らひ、［＃「青空」に傍点］\n\
                   ［＃ここで字下げ終わり］";
        let out = lex(src);
        assert_eq!(out.registry.count_kind(Sentinel::Inline), 3);
        assert_eq!(out.registry.count_kind(Sentinel::BlockLeaf), 0);
        assert_eq!(out.registry.count_kind(Sentinel::BlockOpen), 1);
        assert_eq!(out.registry.count_kind(Sentinel::BlockClose), 1);
        for (pos, _) in out.registry.iter_kind(Sentinel::Inline) {
            assert!(out.registry.node_at(NormalizedOffset::new(pos)).is_some());
        }
    }

    #[test]
    fn block_open_close_padding_is_blank_line_sentinel_blank_line() {
        let src = "［＃ここから2字下げ］\nbody\n［＃ここで字下げ終わり］";
        let out = lex(src);

        let (open_pos, _) = out
            .registry
            .iter_kind(Sentinel::BlockOpen)
            .next()
            .expect("one open entry");
        let (close_pos, _) = out
            .registry
            .iter_kind(Sentinel::BlockClose)
            .next()
            .expect("one close entry");

        let bytes = out.normalized.as_bytes();
        let open_sentinel_bytes = "\u{E003}".as_bytes();
        let close_sentinel_bytes = "\u{E004}".as_bytes();

        assert!(open_pos as usize >= 2);
        assert_eq!(&bytes[(open_pos as usize - 2)..open_pos as usize], b"\n\n");
        let open_after = open_pos as usize + open_sentinel_bytes.len();
        assert_eq!(&bytes[open_pos as usize..open_after], open_sentinel_bytes);
        assert!(open_after + 2 <= bytes.len());
        assert_eq!(&bytes[open_after..open_after + 2], b"\n\n");

        assert!(close_pos as usize >= 2);
        assert_eq!(
            &bytes[(close_pos as usize - 2)..close_pos as usize],
            b"\n\n"
        );
        let close_after = close_pos as usize + close_sentinel_bytes.len();
        assert_eq!(
            &bytes[close_pos as usize..close_after],
            close_sentinel_bytes
        );
        assert!(close_after + 2 <= bytes.len());
        assert_eq!(&bytes[close_after..close_after + 2], b"\n\n");
    }
}

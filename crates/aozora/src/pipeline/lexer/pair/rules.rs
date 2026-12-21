pub(crate) fn nearest_bracket<K: Eq + Copy, S>(stack: &[(K, S)], bracket: K) -> Option<usize> {
    let mut index = stack.len();
    while index > 0 {
        index -= 1;
        if stack[index].0 == bracket {
            return Some(index);
        }
    }
    None
}

pub(crate) fn outermost_bracket<K: Eq + Copy, S>(stack: &[(K, S)], bracket: K) -> Option<usize> {
    let mut depth = 0;
    while depth < stack.len() && stack[depth].0 != bracket {
        depth += 1;
    }
    (depth < stack.len()).then_some(depth)
}

/// `mutants::skip` applies because host tests omit Kani proofs.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod proofs {
    use super::{nearest_bracket, outermost_bracket};

    #[kani::proof]
    #[kani::unwind(9)]
    fn bracket_recovery() {
        let any = || (kani::any::<bool>(), ());
        let frames = [any(), any(), any(), any(), any(), any(), any(), any()];
        let len: usize = kani::any();
        kani::assume(len <= frames.len());
        let stack = &frames[..len];
        let nearest = nearest_bracket(stack, true);
        let outermost = outermost_bracket(stack, true);
        let retained = outermost.unwrap_or(len);
        if let Some(index) = outermost {
            assert!(index < len && stack[index].0);
        }
        if let Some(index) = nearest {
            assert!(index < len && stack[index].0);
        }
        let mut index = 0;
        while index < len {
            if stack[index].0 {
                assert!(retained <= index);
                assert!(nearest.is_some_and(|found| found >= index));
            }
            index += 1;
        }
        kani::cover!(len > 0 && nearest.is_none());
        kani::cover!(retained > 0 && nearest == Some(retained));
        kani::cover!(len == frames.len() && retained == 1 && nearest == Some(6));
    }
}

/// `mutants::skip` applies because host tests omit Kani controls.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod rejecting_controls {
    use super::{nearest_bracket, outermost_bracket};

    #[kani::proof]
    #[kani::unwind(4)]
    fn close_outer_bracket() {
        let stack = [(true, ()), (true, ()), (false, ())];
        assert!(nearest_bracket(&stack, true) == Some(0));
    }

    #[kani::proof]
    #[kani::unwind(4)]
    fn keep_bracket_across_newline() {
        let stack = [(false, ()), (true, ()), (true, ())];
        assert!(outermost_bracket(&stack, true) == Some(2));
    }
}

#[cfg(test)]
mod tests {
    use super::outermost_bracket;

    #[test]
    fn notation_rule_boundaries_require_an_existing_bracket() {
        let stack = [(false, ()), (true, ()), (true, ())];
        assert_eq!(outermost_bracket(&stack[..0], true), None);
        assert_eq!(outermost_bracket(&stack[..1], true), None);
        assert_eq!(outermost_bracket(&stack, true), Some(1));
        assert_eq!(outermost_bracket(&stack, false), Some(0));
    }
}

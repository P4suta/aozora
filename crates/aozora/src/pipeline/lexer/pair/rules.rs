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

pub(crate) fn unclosed_frame_count<K: Eq + Copy, S>(mut stack: &[(K, S)], bracket: K) -> usize {
    while let [(kind, _), rest @ ..] = stack {
        if *kind == bracket {
            return stack.len();
        }
        stack = rest;
    }
    0
}

/// `mutants::skip` applies because host tests omit Kani proofs.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod proofs {
    use super::{nearest_bracket, unclosed_frame_count};

    #[kani::proof]
    #[kani::unwind(9)]
    fn bracket_recovery() {
        let any = || (kani::any::<bool>(), ());
        let frames = [any(), any(), any(), any(), any(), any(), any(), any()];
        let len: usize = kani::any();
        kani::assume(len <= frames.len());
        let stack = &frames[..len];
        let nearest = nearest_bracket(stack, true);
        let unclosed = unclosed_frame_count(stack, true);
        assert!(unclosed <= len);
        let retained = len - unclosed;
        assert!(retained == len || stack[retained].0);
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
    use super::{nearest_bracket, unclosed_frame_count};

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
        assert!(unclosed_frame_count(&stack, true) == 1);
    }
}

#[cfg(test)]
mod tests {
    use std::array;

    use super::unclosed_frame_count;

    #[test]
    fn newline_unwinds_every_frame_from_the_first_bracket() {
        for mask in 0..=u8::MAX {
            let stack = array::from_fn::<_, 8, _>(|index| (mask & (1 << index) != 0, ()));
            for len in 0..=stack.len() {
                let expected = len.saturating_sub(mask.trailing_zeros() as usize);
                assert_eq!(unclosed_frame_count(&stack[..len], true), expected);
            }
        }
    }
}

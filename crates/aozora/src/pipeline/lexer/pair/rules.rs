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

pub(crate) fn retained_depth<K: Eq + Copy, S>(stack: &[(K, S)], bracket: K) -> usize {
    stack
        .iter()
        .position(|(kind, _)| *kind == bracket)
        .unwrap_or(stack.len())
}

/// `mutants::skip` applies because host tests omit Kani proofs.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod proofs {
    use super::{nearest_bracket, retained_depth};

    #[kani::proof]
    #[kani::unwind(9)]
    fn bracket_recovery() {
        let any = || (kani::any::<bool>(), ());
        let frames = [any(), any(), any(), any(), any(), any(), any(), any()];
        let len: usize = kani::any();
        kani::assume(len <= frames.len());
        let stack = &frames[..len];
        let nearest = nearest_bracket(stack, true);
        let retained = retained_depth(stack, true);
        assert!(retained <= len);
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
    use super::{nearest_bracket, retained_depth};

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
        assert!(retained_depth(&stack, true) == 2);
    }
}

#[cfg(test)]
mod tests {
    use std::array;

    use super::retained_depth;

    #[test]
    fn newline_retains_exactly_the_frames_before_the_first_bracket() {
        for mask in 0..=u8::MAX {
            let stack = array::from_fn::<_, 8, _>(|index| (mask & (1 << index) != 0, ()));
            for len in 0..=stack.len() {
                let expected = (mask.trailing_zeros() as usize).min(len);
                assert_eq!(retained_depth(&stack[..len], true), expected);
            }
        }
    }
}

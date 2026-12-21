#[cfg(kani)]
use std::convert::TryFrom;

pub(crate) fn fits(len: usize, limit: usize) -> bool {
    len <= limit && u32::try_from(len).is_ok()
}

pub(crate) fn edited_length(len: usize, cut: usize, added: usize, limit: usize) -> Option<usize> {
    let edited = len.checked_sub(cut)?.checked_add(added)?;
    (fits(len, limit) && fits(edited, limit)).then_some(edited)
}

/// `mutants::skip` applies because host tests omit Kani proofs.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod proofs {
    use super::{edited_length, fits};

    #[kani::proof]
    fn bounded_lengths() {
        let len: usize = kani::any();
        let limit: usize = kani::any();
        let (removed, inserted): (usize, usize) = kani::any();
        let sanitized: usize = kani::any();
        let cap = (limit as u128).min(u128::from(u32::MAX));
        let sum = len as u128 + inserted as u128;
        let edited = edited_length(len, removed, inserted, limit);
        assert_eq!(fits(len, limit), len as u128 <= cap);
        assert_eq!(fits(sanitized, limit), sanitized as u128 <= cap);
        assert_eq!(
            edited.is_some(),
            len as u128 <= cap && removed <= len && sum <= cap + removed as u128
        );
        if let Some(result) = edited {
            assert_eq!(result as u128 + removed as u128, sum);
        }
        kani::cover!(edited == Some(u32::MAX as usize));
        kani::cover!(len == u32::MAX as usize && inserted == 1 && removed == 0 && edited.is_none());
        kani::cover!(fits(len, limit) && !fits(sanitized, limit));
    }
}

/// `mutants::skip` applies because host tests omit Kani controls.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod rejecting_controls {
    #[kani::proof]
    fn accept_overflow() {
        assert!(super::edited_length(u32::MAX as usize, 0, 1, usize::MAX).is_some());
    }
}

#[cfg(test)]
mod tests {
    use super::edited_length;

    #[test]
    fn notation_rule_boundaries_require_both_lengths_to_fit() {
        assert_eq!(edited_length(4, 2, 3, 5), Some(5));
        assert_eq!(edited_length(5, 3, 1, 5), Some(3));
        assert_eq!(edited_length(4, 2, 3, 4), None);
        assert_eq!(edited_length(5, 3, 1, 4), None);
        assert_eq!(edited_length(1, 2, 0, 5), None);
        assert_eq!(edited_length(1, 0, usize::MAX, usize::MAX), None);
    }
}

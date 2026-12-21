pub(crate) const fn precedes(start: u32, len: usize, cutoff: u32) -> bool {
    match cutoff.checked_sub(start) {
        Some(space) => len <= space as usize,
        None => false,
    }
}

#[cfg(kani)]
mod proofs {
    use super::precedes;

    #[kani::proof]
    #[kani::unwind(1)]
    fn complete_referent() {
        let start: u32 = kani::any();
        let len: usize = kani::any();
        let cutoff: u32 = kani::any();
        let end = u128::from(start) + len as u128;
        assert!(precedes(start, len, cutoff) == (end <= u128::from(cutoff)));
        kani::cover!(start < cutoff && end == u128::from(cutoff));
        kani::cover!(start < cutoff && end > u128::from(cutoff));
        kani::cover!(start > cutoff);
    }
}

#[cfg(kani)]
mod rejecting_controls {
    use super::precedes;

    #[kani::proof]
    fn accept_partial_target() {
        assert!(precedes(0, "甲［".len(), 3));
    }

    #[kani::proof]
    fn discard_adjacent_target() {
        assert!(!precedes(0, "甲".len(), 3));
    }
}

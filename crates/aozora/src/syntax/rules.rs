pub(crate) const fn is_kanji(point: u32) -> bool {
    matches!(
        point,
        0x3400..=0x4dbf
            | 0x4e00..=0x9fff
            | 0xf900..=0xfaff
            | 0x20000..=0x2ffff
            | 0x3005..=0x3007
            | 0x30f6
    )
}

/// `mutants::skip` applies because host tests omit Kani proofs.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod proofs {
    use super::is_kanji;

    #[kani::proof]
    #[kani::unwind(1)]
    fn kanji_membership() {
        let point: u32 = kani::any();
        let han = (0x3400..0x4dc0).contains(&point)
            || (0x4e00..0xa000).contains(&point)
            || (0xf900..0xfb00).contains(&point)
            || (0x20000..0x30000).contains(&point);
        let exception = point == '仝' as u32
            || point == '々' as u32
            || point == '〆' as u32
            || point == '〇' as u32
            || point == 'ヶ' as u32;
        assert!(is_kanji(point) == (han || exception));
        kani::cover!(han && !exception);
        kani::cover!(exception && !han);
        kani::cover!(!is_kanji(point));
    }
}

/// `mutants::skip` applies because host tests omit Kani controls.
#[cfg(kani)]
#[cfg_attr(test, mutants::skip)]
mod rejecting_controls {
    use super::is_kanji;

    #[kani::proof]
    fn split_small_ke() {
        assert!(!is_kanji('ヶ' as u32));
    }

    #[kani::proof]
    fn include_small_ka() {
        assert!(is_kanji('ヵ' as u32));
    }

    #[kani::proof]
    fn split_ideographic_zero() {
        assert!(!is_kanji('〇' as u32));
    }
}

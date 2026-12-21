#[test]
fn header_is_staged_beside_the_library() {
    let executable = std::env::current_exe().unwrap();
    let profile = executable
        .ancestors()
        .find(|path| path.ends_with("deps") || path.ends_with("build"))
        .and_then(std::path::Path::parent)
        .expect("test binary under the Cargo profile directory");
    let staged = std::fs::read(profile.join("aozora.h")).ok();
    let expected = include_bytes!("../include/aozora.h");
    assert_eq!(staged.as_deref(), Some(expected.as_slice()));
}

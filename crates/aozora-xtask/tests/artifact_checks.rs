//! Exercises the environment passed to nested Cargo builds.

#![cfg(unix)]

use std::process::Command;

#[test]
fn sanitizers_only_instrument_the_workspace_command() {
    for (mode, name) in [("asan", "address"), ("tsan", "thread")] {
        let script = r#"cargo() { printf '%s\n' "${RUSTFLAGS-}" "${RUSTDOCFLAGS-}" "$@"; }
            source scripts/sanitizers.sh"#;
        let output = Command::new("bash")
            .current_dir(concat!(env!("CARGO_MANIFEST_DIR"), "/../.."))
            .args(["-c", script, "test", mode])
            .output()
            .expect("start sanitizer script");
        assert!(output.status.success());
        let command = String::from_utf8(output.stdout).expect("Cargo arguments");
        let mut args = command.lines();
        assert_eq!([args.next(), args.next()], [Some(""), Some("")]);
        for key in ["rustflags", "rustdocflags"] {
            assert!(command.contains(&format!(r#"build.{key}=["-Zsanitizer={name}"]"#)));
        }
    }
}

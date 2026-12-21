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

#[test]
fn check_vsix_contents_on_each_platform() {
    let workflow = include_str!("../../../.github/workflows/release-ready.yml");
    let (_, package) = workflow
        .split_once("test -n \"$vsix\"")
        .expect("VSIX build");
    let (check, _) = package.split_once("chmod 0755").expect("server check");
    let fixture = r#"
        vsix=fixture.vsix
        version=1.0.0
        export TMPDIR="$PWD"
        mkdir -p extension/server
        server=extension/server/aozora
        if [[ "$CARGO_TARGET" == *-windows-* ]]; then
            server+=.exe
            unzip() { return 127; }
            7z() {
                [[ "$1" == x && "$2" == "$vsix" && "$3" == -o* ]] || return 1
                command unzip -q "$2" -d "${3#-o}"
            }
        fi
        if command -v jaq >/dev/null; then jq() { jaq "$@"; }; fi
        printf '{"version":"1.0.0"}' > extension/package.json
        touch "$server" extension/{NOTICE,LICENSE-MIT,LICENSE-APACHE,SBOM.cdx.json}
        case "$scenario" in
            mismatch) version=2.0.0 ;;
            incomplete) mv extension/NOTICE other ;;
            missing) mv "$server" other ;;
        esac
        zip -qr "$vsix" extension
    "#;
    for target in [
        "x86_64-pc-windows-msvc",
        "aarch64-pc-windows-msvc",
        "x86_64-unknown-linux-gnu",
    ] {
        for scenario in ["complete", "mismatch", "incomplete", "missing"] {
            let directory = tempfile::tempdir().expect("extension fixture");
            let result = Command::new("bash")
                .current_dir(directory.path())
                .env("CARGO_TARGET", target)
                .env("scenario", scenario)
                .args(["-euc", &format!("{fixture}\n{check}")])
                .output()
                .expect("verify archive");
            assert_eq!(
                result.status.success(),
                scenario == "complete",
                "{target} {scenario}: {}",
                String::from_utf8_lossy(&result.stderr)
            );
        }
    }
}

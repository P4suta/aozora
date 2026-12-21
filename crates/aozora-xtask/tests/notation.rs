//! Checks the model through the same Lean invocation used for releases.

use std::fs;
use std::iter;
use std::path::Path;
use std::process::Command;

#[test]
fn release_uses_the_locked_lean_github_backend() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let read = |file| {
        fs::read_to_string(root.join(file))
            .expect("tool manifest")
            .parse::<toml::Table>()
            .expect("valid TOML")
    };
    let tool = "github:leanprover/lean4";
    let manifest = read("mise.toml");
    let request = manifest["tools"].get(tool);
    assert!(request.is_some());
    let version = &request.expect("tool request")["version"];
    let lock = read("mise.lock");
    let entries = lock["tools"][tool].as_array().expect("locked releases");
    assert_ne!(entries.as_slice(), []);
    for entry in entries {
        assert_eq!(entry["backend"].as_str(), Some(tool));
        assert_eq!(&entry["version"], version);
    }
    let workflow = fs::read_to_string(root.join(".github/workflows/release-ready.yml"))
        .expect("release workflow");
    assert!(workflow.split_whitespace().any(|word| word == tool));
}

#[test]
fn contract_gate_runs_notation_regressions() {
    let output = Command::new("just")
        .arg("--justfile")
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../Justfile"))
        .args(["--dry-run", "ci-rust-contracts"])
        .output()
        .expect("inspect contract gate");
    assert!(output.status.success());
    let commands = String::from_utf8(output.stderr).expect("UTF-8 commands");
    let targets = [
        "-p aozora ",
        "--lib",
        "-p tree-sitter-aozora ",
        "--bin xtask",
    ];
    let missing = targets.into_iter().find(|&target| {
        !commands.lines().any(|line| {
            line.starts_with("cargo nextest run ")
                && line.contains(target)
                && line.contains("--no-tests fail")
        })
    });
    assert_eq!(missing, None, "{commands}");
}

#[test]
#[ignore = "requires the pinned Lean toolchain"]
fn ruby_model_emits_each_marker_decision() {
    let output = Command::new("just")
        .arg("--justfile")
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../Justfile"))
        .arg("notation-model")
        .output()
        .expect("start just");
    assert_eq!(
        output.status.code(),
        Some(0),
        "model check failed: {}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    let decisions = String::from_utf8(output.stdout).expect("UTF-8 model output");
    let mut rows = decisions.lines();
    let classes = ["kanji", "hiragana", "katakana", "latin", "greek", "symbol"];
    let bases = iter::once(None).chain(classes.map(Some));
    for external in [false, true] {
        for base in bases.clone() {
            let mut check = |required, previous: &str| {
                assert_eq!(
                    rows.next(),
                    Some(if required { "true" } else { "false" }),
                    "external={external}, base={base:?}, previous={previous}"
                );
            };
            let mixed = !external && base.is_none();
            check(mixed, "boundary");
            check(true, "bar");
            for text in classes {
                check(mixed || base == Some(text), text);
            }
            for gaiji in bases.clone() {
                check(external || mixed || base == gaiji, "external character");
            }
        }
    }
    assert_eq!(rows.next(), None, "extra model output");
}

#[test]
#[ignore = "requires the pinned Lean toolchain"]
fn model_rejects_unproved_axioms() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let model = fs::read_to_string(root.join("tools/Ruby.lean")).expect("ruby model");
    let control = "axiom oracle : False\ninductive Script";
    let counterfeit = model.replacen("inductive Script", control, 1);
    let temp = tempfile::Builder::new()
        .prefix("Counterexample")
        .suffix(".lean")
        .tempfile_in(root.join("target"))
        .expect("model with an unproved axiom");
    fs::write(temp.path(), counterfeit).expect("write rejecting control");
    let relative = temp
        .path()
        .strip_prefix(&root)
        .expect("relative model path");
    let output = Command::new("just")
        .current_dir(&root)
        .arg("notation-model")
        .arg(relative)
        .output()
        .expect("check rejecting control");
    assert_eq!(output.status.code(), Some(1), "reject an unproved axiom");
    let diagnostic = String::from_utf8_lossy(&output.stdout);
    assert_eq!(
        diagnostic.matches("unproved axiom: oracle").count(),
        1,
        "unexpected rejection: {diagnostic}{}",
        String::from_utf8_lossy(&output.stderr)
    );
}

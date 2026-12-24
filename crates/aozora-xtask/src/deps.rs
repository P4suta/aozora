use std::env;
use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;

use clap::{Args, Subcommand};

const SERVICE_NAME: &str = "aozora-deps-check";

#[derive(Args)]
pub(crate) struct DepsArgs {
    #[command(subcommand)]
    pub(crate) cmd: DepsCmd,
}

#[derive(Subcommand)]
pub(crate) enum DepsCmd {
    /// Install or refresh the weekly dependency-check timer.
    InstallTimer,
    /// Remove the dependency-check timer and service while keeping its log.
    UninstallTimer,
    /// Show the timer's current status, the next scheduled run, and the most recent journal entries.
    Status,
}

pub(crate) fn dispatch(args: &DepsArgs) -> Result<(), String> {
    match args.cmd {
        DepsCmd::InstallTimer => install_timer(),
        DepsCmd::UninstallTimer => uninstall_timer(),
        DepsCmd::Status => status(),
    }
}

#[expect(
    clippy::print_stdout,
    reason = "the command reports results and diagnostics to developers"
)]
fn install_timer() -> Result<(), String> {
    let repo_root = locate_repo_root()?;
    let unit_dir = unit_dir()?;
    let state_dir = state_dir()?;
    let log_file = state_dir.join("deps-check.log");

    fs::create_dir_all(&unit_dir).map_err(|e| format!("create {}: {e}", unit_dir.display()))?;
    fs::create_dir_all(&state_dir).map_err(|e| format!("create {}: {e}", state_dir.display()))?;

    let service_unit = render_service_unit(&repo_root, &log_file);
    let timer_unit = render_timer_unit(&repo_root);

    let service_path = unit_dir.join(format!("{SERVICE_NAME}.service"));
    let timer_path = unit_dir.join(format!("{SERVICE_NAME}.timer"));

    fs::write(&service_path, service_unit)
        .map_err(|e| format!("write {}: {e}", service_path.display()))?;
    fs::write(&timer_path, timer_unit)
        .map_err(|e| format!("write {}: {e}", timer_path.display()))?;

    systemctl(["daemon-reload"])?;
    systemctl(["enable", "--now", &format!("{SERVICE_NAME}.timer")])?;

    println!("Installed:");
    println!("  {}", service_path.display());
    println!("  {}", timer_path.display());
    println!("Log: {}", log_file.display());
    println!();
    println!("Next run:");
    list_timers()?;
    println!();
    println!("Run once now (sanity-check):");
    println!("  systemctl --user start {SERVICE_NAME}.service");
    println!("Tail journal:");
    println!("  journalctl --user -u {SERVICE_NAME} -f");
    Ok(())
}

#[expect(
    clippy::print_stdout,
    reason = "the command reports results and diagnostics to developers"
)]
fn uninstall_timer() -> Result<(), String> {
    drop(systemctl([
        "disable",
        "--now",
        &format!("{SERVICE_NAME}.timer"),
    ]));

    let unit_dir = unit_dir()?;
    let service_path = unit_dir.join(format!("{SERVICE_NAME}.service"));
    let timer_path = unit_dir.join(format!("{SERVICE_NAME}.timer"));

    for path in [&timer_path, &service_path] {
        match fs::remove_file(path) {
            Ok(()) => println!("removed {}", path.display()),
            Err(e) if e.kind() == io::ErrorKind::NotFound => {
                println!("(already absent) {}", path.display());
            }
            Err(e) => return Err(format!("remove {}: {e}", path.display())),
        }
    }

    systemctl(["daemon-reload"])?;
    let log_file = state_dir()?.join("deps-check.log");
    println!();
    println!(
        "(log file at {} preserved — delete manually if desired)",
        log_file.display()
    );
    Ok(())
}

#[expect(
    clippy::print_stdout,
    reason = "the command reports results and diagnostics to developers"
)]
fn status() -> Result<(), String> {
    if !unit_installed()? {
        return Err(
            "Timer not installed. Run: cargo run -p aozora-xtask -- deps install-timer".to_owned(),
        );
    }
    print_systemctl(["status", &format!("{SERVICE_NAME}.timer"), "--no-pager"]);
    println!();
    println!("Recent runs:");
    print_systemctl_raw(
        "journalctl",
        ["--user", "-u", SERVICE_NAME, "-n", "30", "--no-pager"],
    );
    Ok(())
}

fn locate_repo_root() -> Result<PathBuf, String> {
    let cwd = env::current_dir().map_err(|e| format!("cwd: {e}"))?;
    let mut here: &Path = &cwd;
    loop {
        let cargo_toml = here.join("Cargo.toml");
        if cargo_toml.exists() {
            let body = fs::read_to_string(&cargo_toml)
                .map_err(|e| format!("read {}: {e}", cargo_toml.display()))?;
            if body.contains("[workspace]") {
                return Ok(here.to_path_buf());
            }
        }
        match here.parent() {
            Some(parent) => here = parent,
            None => {
                return Err(
                    "could not find workspace root (no Cargo.toml with [workspace] above CWD)"
                        .into(),
                );
            }
        }
    }
}

fn unit_dir() -> Result<PathBuf, String> {
    let base = env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .or_else(|| env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))
        .ok_or("neither XDG_CONFIG_HOME nor HOME is set")?;
    Ok(base.join("systemd").join("user"))
}

fn state_dir() -> Result<PathBuf, String> {
    let base = env::var_os("XDG_STATE_HOME")
        .map(PathBuf::from)
        .or_else(|| env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/state")))
        .ok_or("neither XDG_STATE_HOME nor HOME is set")?;
    Ok(base.join("aozora"))
}

fn render_service_unit(repo_root: &Path, log_file: &Path) -> String {
    format!(
        "\
[Unit]
Description=Weekly aozora workspace dependency-health check (just deps-check)
Documentation=file://{repo}/CONTRIBUTING.md
ConditionPathExists={repo}/Justfile

[Service]
Type=oneshot
WorkingDirectory={repo}
Environment=MISE_IGNORED_CONFIG_PATHS=%h/.config/mise/config.toml
# Tee output to a rolling log so 'just deps-status' (and the user's
# eyeball) can see the most recent run; `journalctl --user -u {svc}`
# is the structured alternative.
ExecStart=/bin/bash -lc 'mise exec --locked -- just deps-check 2>&1 | tee -a \"{log}\"'
Nice=10
IOSchedulingClass=idle
",
        repo = repo_root.display(),
        log = log_file.display(),
        svc = SERVICE_NAME,
    )
}

fn render_timer_unit(repo_root: &Path) -> String {
    format!(
        "\
[Unit]
Description=Run aozora deps-check weekly (Sunday 03:30 local)
Documentation=file://{repo}/CONTRIBUTING.md

[Timer]
# Sunday at 03:30 local time, with Persistent=true so a missed run
# (laptop asleep) fires on next boot. RandomizedDelaySec spreads
# multiple machines on the same LAN so we don't hit crates.io in
# lock-step. Same cadence as the user-level 'mise upgrade --bump'
# timer (dotfiles) — keeps tooling and deps refresh on the same
# weekly rhythm.
OnCalendar=Sun *-*-* 03:30:00
Persistent=true
RandomizedDelaySec=30m

[Install]
WantedBy=timers.target
",
        repo = repo_root.display(),
    )
}

fn systemctl<I, S>(args: I) -> Result<(), String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<OsStr>,
{
    let mut cmd = Command::new("systemctl");
    cmd.arg("--user");
    for a in args {
        cmd.arg(a);
    }
    let status = cmd
        .status()
        .map_err(|e| format!("spawn systemctl --user: {e}"))?;
    if !status.success() {
        return Err(format!("systemctl --user exited with status {status}"));
    }
    Ok(())
}

fn print_systemctl<const N: usize>(args: [&str; N]) {
    print_systemctl_raw("systemctl", {
        let mut full: Vec<&str> = vec!["--user"];
        full.extend(args);
        full
    });
}

fn print_systemctl_raw<I, S>(bin: &str, args: I)
where
    I: IntoIterator<Item = S>,
    S: AsRef<OsStr>,
{
    let mut cmd = Command::new(bin);
    for a in args {
        cmd.arg(a);
    }
    drop(cmd.status());
}

fn list_timers() -> Result<(), String> {
    let mut cmd = Command::new("systemctl");
    cmd.args([
        "--user",
        "list-timers",
        &format!("{SERVICE_NAME}.timer"),
        "--no-pager",
    ]);
    cmd.status()
        .map_err(|e| format!("spawn systemctl list-timers: {e}"))?;
    Ok(())
}

fn unit_installed() -> Result<bool, String> {
    let path = unit_dir()?.join(format!("{SERVICE_NAME}.timer"));
    Ok(path.exists())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn workspace_root() -> &'static Path {
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .and_then(Path::parent)
            .expect("workspace root")
    }

    fn read_json(relative: &str) -> serde_json::Value {
        let path = workspace_root().join(relative);
        let text =
            fs::read_to_string(&path).unwrap_or_else(|e| panic!("read {}: {e}", path.display()));
        serde_json::from_str(&text).unwrap_or_else(|e| panic!("parse {}: {e}", path.display()))
    }

    #[test]
    fn renovate_is_the_only_update_bot() {
        assert!(
            !workspace_root().join(".github/dependabot.yml").exists(),
            "Dependabot would reopen every update Renovate already proposes"
        );
        let config = read_json("renovate.json");
        let extends = config["extends"].as_array().expect("an extends list");
        assert!(
            extends
                .iter()
                .any(|preset| preset == "github>34dipity/renovate-config"),
            "renovate.json layers on the shared 34dipity policy: {extends:?}"
        );
    }

    #[test]
    fn renovate_filters_crates_by_workspace_msrv() {
        let manifest = fs::read_to_string(workspace_root().join("Cargo.toml"))
            .expect("workspace manifest")
            .parse::<toml::Table>()
            .expect("valid TOML");
        let msrv = manifest["workspace"]["package"]["rust-version"]
            .as_str()
            .expect("workspace MSRV");
        let config = read_json("renovate.json");
        assert!(
            config["packageRules"]
                .as_array()
                .expect("package rules")
                .iter()
                .any(|rule| {
                    rule["matchDatasources"] == serde_json::json!(["crate"])
                        && rule["constraintsFiltering"] == "strict"
                        && rule["constraints"]["rust"] == msrv
                })
        );
    }

    #[test]
    fn vscode_typings_ceiling_is_the_engine_floor() {
        let config = read_json("renovate.json");
        let ceiling = config["packageRules"]
            .as_array()
            .expect("a packageRules list")
            .iter()
            .find(|rule| {
                rule["matchPackageNames"]
                    .as_array()
                    .is_some_and(|names| names.iter().any(|name| name == "@types/vscode"))
            })
            .and_then(|rule| rule["allowedVersions"].as_str())
            .and_then(|range| range.strip_prefix("<="))
            .expect("renovate.json caps @types/vscode with `<=`");
        let manifest = read_json("editors/vscode/package.json");
        let floor = manifest["engines"]["vscode"]
            .as_str()
            .and_then(|range| range.strip_prefix('^'))
            .expect("engines.vscode is a caret range");
        assert_eq!(
            ceiling, floor,
            "raise the @types/vscode ceiling together with engines.vscode"
        );
    }

    #[test]
    fn service_unit_bakes_in_repo_and_log_paths() {
        let unit = render_service_unit(Path::new("/repo/aozora"), Path::new("/state/deps.log"));
        assert!(
            unit.contains("WorkingDirectory=/repo/aozora"),
            "WorkingDirectory pins the checkout: {unit}"
        );
        assert!(
            unit.contains("ConditionPathExists=/repo/aozora/Justfile"),
            "guards on the Justfile: {unit}"
        );
        assert!(
            unit.contains("tee -a \"/state/deps.log\""),
            "tees output to the rolling log: {unit}"
        );
    }

    #[test]
    fn service_unit_uses_the_locked_native_environment() {
        let unit = render_service_unit(Path::new("/repo"), Path::new("/log"));
        assert!(unit.contains("Type=oneshot"), "oneshot unit: {unit}");
        assert!(
            unit.contains("MISE_IGNORED_CONFIG_PATHS=%h/.config/mise/config.toml"),
            "ignores user-global mise configuration: {unit}"
        );
        assert!(
            unit.contains("mise exec --locked -- just deps-check"),
            "uses the locked native toolchain: {unit}"
        );
        assert!(
            unit.contains("just deps-check"),
            "invokes the deps-check recipe: {unit}"
        );
    }

    #[test]
    fn timer_unit_is_weekly_and_persistent() {
        let unit = render_timer_unit(Path::new("/repo/aozora"));
        assert!(
            unit.contains("OnCalendar=Sun *-*-* 03:30:00"),
            "Sunday 03:30 schedule: {unit}"
        );
        assert!(
            unit.contains("Persistent=true"),
            "persistent across boots: {unit}"
        );
        assert!(
            unit.contains("RandomizedDelaySec=30m"),
            "jitter to avoid crates.io lock-step: {unit}"
        );
        assert!(
            unit.contains("WantedBy=timers.target"),
            "installs into timers.target: {unit}"
        );
        assert!(
            unit.contains("file:///repo/aozora/CONTRIBUTING.md"),
            "docs URL embeds the repo path: {unit}"
        );
    }
}

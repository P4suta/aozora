#!/usr/bin/env bash

set -euo pipefail

usage() {
	cat <<'EOF'
Usage: scripts/sanitizers.sh <miri|tsan|asan> [--filter <pattern>]

Examples:
  scripts/sanitizers.sh miri
  scripts/sanitizers.sh miri --filter incremental
  scripts/sanitizers.sh tsan --filter concurrent
  scripts/sanitizers.sh asan
EOF
	exit 1
}

if [[ $# -lt 1 ]]; then
	usage
fi

mode="$1"
shift

filter=""
while [[ $# -gt 0 ]]; do
	[[ $1 == --filter && $# -ge 2 ]] || usage
	filter="$2"
	shift 2
done

nightly="nightly-2026-07-15"
set -- --workspace
if [[ -n ${filter} ]]; then
	set -- "$@" -- "${filter}"
fi
case "${mode}" in
miri) exec cargo "+${nightly}" miri test "$@" ;;
tsan) sanitizer=thread ;;
asan) sanitizer=address ;;
*) usage ;;
esac

target="$(rustc -vV | sed -n 's/^host: //p')"
echo ">> running ${sanitizer} sanitizer (target=${target})" >&2
unset RUSTFLAGS RUSTDOCFLAGS CARGO_ENCODED_RUSTFLAGS CARGO_ENCODED_RUSTDOCFLAGS
cargo "+${nightly}" test \
	--config "build.rustflags=[\"-Zsanitizer=${sanitizer}\"]" \
	--config "build.rustdocflags=[\"-Zsanitizer=${sanitizer}\"]" \
	-Z build-std --target "${target}" "$@"

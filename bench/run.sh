#!/usr/bin/env bash
# Runs the wrk benchmark grid against a server that is already running.
# Usage: ./bench/run.sh <label> [--quick]
set -euo pipefail

usage() {
    echo "Usage: ./bench/run.sh <label> [--quick]"
    echo "  <label>   names the run, e.g. stage6-baseline (letters, digits, . _ -)"
    echo "  --quick   5 s runs, 1 run per combination, to check the script works"
}
die() { echo "Error: $*" >&2; exit 1; }

label=""
quick=0
for arg in "$@"; do
    case "$arg" in
        --quick) quick=1 ;;
        -h|--help) usage; exit 0 ;;
        -*) usage >&2; die "unknown option: $arg" ;;
        *) [[ -z "$label" ]] || { usage >&2; die "only one label is allowed"; }
           label="$arg" ;;
    esac
done
[[ -n "$label" ]] || { usage >&2; exit 1; }
[[ "$label" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || die "bad label '$label': use letters, digits, . _ -"

cd "$(dirname "${BASH_SOURCE[0]}")/.."

files=(1k 100k 10m)
connections=(1 10 50 100)
runs=3
duration=30
warmup=10
if (( quick )); then
    runs=1
    duration=5
    warmup=5
fi
base_url="https://localhost:8080/bench"
out="bench/results/$label"

# --- checks ---
for tool in wrk taskset curl; do
    command -v "$tool" >/dev/null || die "$tool is not installed"
done
for f in "${files[@]}"; do
    [[ -f "www/bench/$f.bin" ]] || die "www/bench/$f.bin is missing"
done
[[ ! -e "$out" ]] || die "$out already exists. Pick another label or remove it."
code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$base_url/1k.bin") || true
[[ "$code" == 200 ]] || die "expected 200 from $base_url/1k.bin, got '$code'. Is the server running?"

ulimit -n 65535 2>/dev/null || echo "Warning: could not raise the open-files limit (now $(ulimit -n))" >&2

# --- setup info ---
mkdir -p "$out"
trap 'echo "Stopped early. Results in $out are incomplete; remove it before reusing this label." >&2' ERR
trap 'echo >&2; echo "Interrupted. Results in $out are incomplete; remove it before reusing this label." >&2; exit 130' INT TERM

# "|| true": wrk --version exits with 1, and head can close the pipe early.
{
    echo "date: $(date --iso-8601=seconds)"
    echo "commit: $(git rev-parse --short HEAD)"
    echo "kernel: $(uname -r)"
    echo
    echo "--- lscpu"
    lscpu | head -20 || true
    echo
    echo "--- free -h"
    free -h
    echo
    echo "--- compiler"
    if command -v clang++ >/dev/null; then clang++ --version; else g++ --version; fi
    echo
    echo "--- wrk"
    { wrk --version 2>&1 || true; } | head -1
} > "$out/setup.txt"

# --- grid ---
total=$(( ${#files[@]} * ${#connections[@]} * runs ))
seconds=$(( total * duration + ${#files[@]} * warmup ))
echo "Label: $label, $total runs of ${duration} s"
echo "Estimated time: $(( seconds / 60 )) min $(( seconds % 60 )) s"

n=0
for f in "${files[@]}"; do
    url="$base_url/$f.bin"
    echo "Warm-up: $f (${warmup} s)"
    taskset -c 8-11 wrk -t4 -c10 -d"${warmup}s" --latency "$url" >/dev/null
    for c in "${connections[@]}"; do
        threads=4
        if (( c == 1 )); then threads=1; fi    # wrk needs at least one connection per thread
        for (( r = 1; r <= runs; r++ )); do
            n=$(( n + 1 ))
            echo "[$n/$total] $f c=$c run $r"
            taskset -c 8-11 wrk -t"$threads" -c"$c" -d"${duration}s" --latency "$url" > "$out/$f-c$c-run$r.txt"
        done
    done
done

echo "Done. Next: python3 bench/summarize.py $out"

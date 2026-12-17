#!/usr/bin/env python3
"""Turn the wrk output of one benchmark run into Markdown tables.

Usage: python3 bench/summarize.py bench/results/<label>
"""
import re
import sys
from pathlib import Path
from statistics import median

TITLES = {"1k": "1 KiB", "100k": "100 KiB", "10m": "10 MiB"}
ERRORS = ["connect", "read", "write", "timeout", "non-2xx"]

# wrk uses 1024-based units for sizes, so 1 MB here is 1024 * 1024 bytes.
TO_MB = {"": 1 / 1024**2, "K": 1 / 1024, "M": 1, "G": 1024, "T": 1024**2}
TO_MS = {"us": 1 / 1000, "ms": 1, "s": 1000, "m": 60_000, "h": 3_600_000}


def find(pattern, text, what):
    match = re.search(pattern, text, re.MULTILINE)
    if not match:
        raise ValueError(f"no {what} found")
    return match


def parse(text):
    """Extract the numbers from one wrk output. Latencies are in ms."""
    result = {"req": float(find(r"^Requests/sec:\s+([\d.]+)", text, "Requests/sec")[1])}

    transfer = find(r"^Transfer/sec:\s+([\d.]+)([KMGT]?)B", text, "Transfer/sec")
    result["mb"] = float(transfer[1]) * TO_MB[transfer[2]]

    for p in (50, 90, 99):
        latency = find(rf"^\s+{p}%\s+([\d.]+)(us|ms|s|m|h)\s*$", text, f"{p}% latency")
        result[f"p{p}"] = float(latency[1]) * TO_MS[latency[2]]

    # Both error lines are missing when there were no errors.
    sockets = re.search(r"Socket errors: connect (\d+), read (\d+), write (\d+), timeout (\d+)", text)
    status = re.search(r"Non-2xx or 3xx responses: (\d+)", text)
    counts = [int(x) for x in sockets.groups()] if sockets else [0] * 4
    counts.append(int(status[1]) if status else 0)
    result.update(zip(ERRORS, counts))
    return result


def format_latency(ms):
    return f"{ms / 1000:.2f} s" if ms >= 1000 else f"{ms:.2f} ms"


def format_errors(row):
    return ", ".join(f"{name} {row[name]:.0f}" for name in ERRORS if row[name]) or "0"


def make_table(title, rows):
    lines = [
        f"### {title}",
        "",
        "| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |",
        "|---|---|---|---|---|---|---|",
    ]
    for connections, row in sorted(rows.items()):
        cells = [
            str(connections),
            f"{row['req']:.0f}",
            f"{row['mb']:.1f}",
            *(format_latency(row[p]) for p in ("p50", "p90", "p99")),
            format_errors(row),
        ]
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__.strip())
    folder = Path(sys.argv[1])
    if not folder.is_dir():
        sys.exit(f"Error: {folder} is not a folder")

    runs = {}  # file -> connections -> list of parsed runs
    for path in sorted(folder.glob("*-c*-run*.txt")):
        name = re.fullmatch(r"(.+)-c(\d+)-run\d+\.txt", path.name)
        if not name:
            continue
        try:
            parsed = parse(path.read_text())
        except ValueError as error:
            print(f"Warning: skipped {path}: {error}", file=sys.stderr)
            continue
        runs.setdefault(name[1], {}).setdefault(int(name[2]), []).append(parsed)
    if not runs:
        sys.exit(f"Error: no usable wrk results in {folder}")

    order = list(TITLES)
    tables = []
    for file in sorted(runs, key=lambda f: (order.index(f) if f in order else len(order), f)):
        rows = {
            connections: {key: median(run[key] for run in results) for key in results[0]}
            for connections, results in runs[file].items()
        }
        tables.append(make_table(TITLES.get(file, file), rows))

    summary = "\n\n".join(tables) + "\n"
    print(summary, end="")
    (folder / "summary.md").write_text(summary)


if __name__ == "__main__":
    main()

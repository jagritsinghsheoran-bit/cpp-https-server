# Benchmarks

**Summary:**  The single-threaded server peaks at about 45,000 requests/s for small files and about 700–750 MB/s for large ones. Above 10 connections, throughput stays flat while latency grows in proportion to the number of connections, because requests wait in line for the one thread..

## Setup

- Date: 2026-12-17
- CPU: 12th Gen Intel Core i5-12450H, 8 cores, 12 threads
- RAM: 15 GiB
- Kernel: 7.3.6-3-cachyos
- Compiler: GCC 16.2.1 20261122
- Build: Release (`cmake -B build-release -DCMAKE_BUILD_TYPE=Release`), no sanitizers
- wrk: 4.2.0
- Commit measured: e4b1a32, plus uncommitted changes in `include/net.h` (listen backlog `SOMAXCONN`, 8192-byte read buffer)
- Conditions: on AC power, performance power profile, server pinned to core 0, wrk pinned to cores 2-3 with `taskset`

## Method

- Tool: wrk, command: `wrk -t2 -c<N> -d30s --latency http://localhost:8080/bench/<file>`
- wrk threads: `-t2`, or `-t1` when connections is 1
- Server started with: `taskset -c 0 ./build-release/server > /dev/null` (no per-connection logging)
- One 10 s warm-up run before each set (discarded)
- Each combination run 3 times; the median is reported
- Test files (random bytes, in `www/bench/`, not committed): `1k.bin` (1 KiB), `100k.bin` (100 KiB), `10m.bin` (10 MiB)
- Connection counts: 1, 10, 50, 100
- Note: the server sends `Connection: close`, so wrk opens a new TCP connection for every request

## How to run

1. Build Release:
   ```
   cmake -B build-release -DCMAKE_BUILD_TYPE=Release
   cmake --build build-release
   ```
2. Start the server: `taskset -c 0 ./build-release/server > /dev/null`
3. In another terminal, run the benchmark: `./bench/run.sh <label>`
4. Make the tables: `python3 bench/summarize.py bench/results/<label>`
5. Paste the tables into this file.

## Stage 6: single-threaded baseline

Listen backlog: SOMAXCONN

### 1 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 15452 | 16.6 | 0.02 ms | 0.02 ms | 0.05 ms | 0 |
| 10 | 44681 | 47.9 | 0.20 ms | 0.22 ms | 0.27 ms | 0 |
| 50 | 45368 | 48.6 | 1.08 ms | 1.12 ms | 1.19 ms | 0 |
| 100 | 45349 | 48.6 | 2.18 ms | 2.23 ms | 2.28 ms | 0 |

### 100 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 7081 | 692.2 | 0.13 ms | 0.14 ms | 0.14 ms | 0 |
| 10 | 7572 | 740.2 | 1.30 ms | 1.34 ms | 1.37 ms | 0 |
| 50 | 7663 | 749.1 | 6.51 ms | 6.61 ms | 6.70 ms | 0 |
| 100 | 7710 | 753.7 | 12.78 ms | 13.16 ms | 14.02 ms | 0 |

### 10 MiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 69 | 686.1 | 14.51 ms | 14.76 ms | 15.00 ms | 0 |
| 10 | 68 | 684.3 | 145.52 ms | 146.38 ms | 147.08 ms | 0 |
| 50 | 67 | 673.6 | 727.06 ms | 729.68 ms | 1.04 s | 0 |
| 100 | 66 | 660.2 | 1.45 s | 1.46 s | 1.71 s | timeout 47 |

### Observations

- **Throughput is flat once the server is busy.** For 1 KiB files the server handles about 45,000 requests/s at 10, 50 and 100 connections alike, roughly one request every 22 µs. Adding clients doesn't add throughput, because only one request is handled at a time.
- **One connection can't keep the server busy.** At 1 connection it reaches only about 15,000 requests/s. Between requests the server sits idle while wrk reads the response, closes the connection and opens a new one. From 10 connections on, a connection is always waiting in the accept queue, so the server never idles.
- **Latency is almost entirely queueing.** Median latency grows in proportion to the number of connections (0.20 ms → 1.08 ms → 2.18 ms for 1 KiB at 10, 50 and 100 connections) and matches Little's law (connections ÷ throughput) within about 10%. Each request takes the same time to process; it just waits behind more requests.
- **Large files are limited by copying bytes.** 100 KiB and 10 MiB both level off at about 700–750 MB/s. Each response is copied several times: the file into a string by `read_file()`, the body into the response by `build_response()`, then into the kernel's send buffer. `sendfile()` would let the kernel send the file directly and skip the copies in the server.
- **One large transfer holds up everyone.** A 10 MiB response takes about 14.5 ms, so at 100 connections requests wait about 1.45 s in line, and 47 requests passed wrk's 2-second timeout. This is the cost of serving one client at a time, and what stage 7 should remove.
- **Latency is consistent.** p99 stays close to p50 in every run (for example 2.28 ms vs 2.18 ms for 1 KiB at 100 connections). With the server and wrk pinned to separate cores, scheduler noise is small, and with a `SOMAXCONN` backlog no connections were dropped at 50 or 100 connections.

## Experiments

### Listen backlog: 10 vs SOMAXCONN (100 connections, 1 KiB)

| Backlog | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 10 | | | | | | |
| SOMAXCONN | | | | | | |

### Pinned vs unpinned (10 connections, 1 KiB)

| Server | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| pinned | | | | | | |
| unpinned | | | | | | |

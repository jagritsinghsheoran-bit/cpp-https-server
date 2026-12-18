# Benchmarks

**Summary:** The single-threaded server (stage 6) peaks at about 45,000 requests/s for small files and about 660–750 MB/s for large ones. Above 10 connections, throughput stays flat while latency grows in proportion to the number of connections, because requests wait in line for the one thread. A pool of 4 worker threads (stage 7) raises this to about 94,000 requests/s for small files and 2,200–2,700 MB/s for large ones. 10 MiB requests scale by 4×, with no timeouts at 100 connections. The small-file result may be limited by wrk, not the server.

## Setup

- Date: 2026-12-17
- CPU: 12th Gen Intel Core i5-12450H, 8 cores, 12 threads
- RAM: 15 GiB
- Kernel: 7.3.6-3-cachyos
- Compiler: GCC 16.2.1 20261122
- Build: Release (`cmake -B build-release -DCMAKE_BUILD_TYPE=Release`), no sanitizers
- wrk: 4.2.0
- Commit measured: a75942d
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
- **Large files are limited by copying bytes.** 100 KiB and 10 MiB both level off at about 660–750 MB/s. Each response is copied several times: the file into a string by `read_file()`, the body into the response by `build_response()`, then into the kernel's send buffer. `sendfile()` would let the kernel send the file directly and skip the copies in the server.
- **One large transfer holds up everyone.** A 10 MiB response takes about 14.5 ms, so at 100 connections requests wait about 1.45 s in line, and 47 requests passed wrk's 2-second timeout. This is the cost of serving one client at a time, and what stage 7 should remove.
- **Latency is consistent.** p99 stays close to p50 in every run (for example 2.28 ms vs 2.18 ms for 1 KiB at 100 connections). With the server and wrk pinned to separate cores, scheduler noise is small, and with a `SOMAXCONN` backlog no connections were dropped at 50 or 100 connections.

## Stage 7: thread pool

The main thread accepts connections and puts them in a queue. A fixed pool of worker threads takes connections from the queue and handles them.

Changes from stage 6:

- Date: 2026-12-18
- Commit measured: 3ae4592
- Server started with: `taskset -c 0,2,4,6 ./build-release/server --threads 4 > /dev/null` (4 worker threads on 4 separate performance cores)
- wrk pinned to CPUs 8-11 (efficiency cores, up to 3.3 GHz), with `-t4`, or `-t1` when connections is 1

Everything else is as in Method.

### 1 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 19155 | 20.5 | 0.03 ms | 0.03 ms | 0.04 ms | 0 |
| 10 | 78283 | 83.9 | 0.06 ms | 0.06 ms | 0.09 ms | 0 |
| 50 | 94312 | 101.1 | 0.20 ms | 0.40 ms | 0.48 ms | 0 |
| 100 | 94276 | 101.1 | 0.43 ms | 0.81 ms | 0.96 ms | 0 |

### 100 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 3950 | 386.1 | 0.20 ms | 0.35 ms | 0.44 ms | 0 |
| 10 | 22499 | 2201.6 | 0.30 ms | 0.35 ms | 0.46 ms | 0 |
| 50 | 22655 | 2211.8 | 2.07 ms | 2.12 ms | 2.19 ms | 0 |
| 100 | 22626 | 2211.8 | 4.37 ms | 4.43 ms | 4.54 ms | 0 |

### 10 MiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 84 | 839.1 | 11.83 ms | 12.11 ms | 12.31 ms | 0 |
| 10 | 260 | 2601.0 | 30.63 ms | 32.29 ms | 33.40 ms | 0 |
| 50 | 269 | 2693.1 | 176.96 ms | 178.38 ms | 189.47 ms | 0 |
| 100 | 266 | 2662.4 | 369.01 ms | 381.40 ms | 400.12 ms | 0 |

### Compared with stage 6

Median requests/s at 100 connections:

| File | Stage 6 | Stage 7 | Change |
|---|---|---|---|
| 1 KiB | 45349 | 94276 | 2.1× |
| 100 KiB | 7710 | 22626 | 2.9× |
| 10 MiB | 66 | 266 | 4.0× |

### Observations

- **Large files scale with the threads.** At 10 MiB, 4 threads serve 4 times as many requests (about 2,600–2,700 MB/s). Median latency at 100 connections drops from 1.45 s to 369 ms, and the 47 timeouts are gone. A large transfer no longer holds up every other client.
- **100 KiB scales by 2.9×,** to about 2,200 MB/s, and stays flat from 10 connections on.
- **1 KiB doubles, but wrk may be the limit.** Throughput stays at about 94,000 requests/s from 50 to 100 connections. In stage 6, connections ÷ throughput matched the median latency (Little's law). Here it gives about 1.06 ms at 100 connections, while the median is 0.43 ms and even p99 is 0.96 ms. So each connection spends more than half its time outside the measured request, in wrk opening and closing connections. This suggests the four wrk threads on the slower cores can't create connections fast enough. 100 KiB and 10 MiB don't show this gap. Watch wrk's CPU use during a 1 KiB run to confirm.
- **Single-connection results aren't comparable.** wrk moved to slower cores at the same time as the server change, so the 1-connection rows measure both. 100 KiB at 1 connection fell from 7,081 to 3,950 requests/s, and its three runs varied (3,863–4,419). The cause isn't known yet.
- **Errors:** the medians show none. One of the three 1 KiB, 10-connection runs had 5 timeouts.

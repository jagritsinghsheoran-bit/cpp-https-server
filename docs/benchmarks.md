# Benchmarks

**Summary:** The single-threaded server (stage 6) peaks at about 45,000 requests/s for small files and about 660–750 MB/s for large ones. Above 10 connections, throughput stays flat while latency grows in proportion to the number of connections, because requests wait in line for the one thread. A pool of 4 worker threads (stage 7) raises this to about 94,000 requests/s for small files and 2,200–2,700 MB/s for large ones. 10 MiB requests scale by 4×, with no timeouts at 100 connections. The small-file result may be limited by wrk, not the server. With keep-alive (also stage 7), a single connection serves about 40,000 requests/s for 1 KiB files, 2.1× the thread pool without it. But a worker now stays with one connection until it ends, so with more connections than workers only 4 connections get answers; the keep-alive rows above 4 connections measure 4. After a fix (a 2 s idle timeout, and no keep-alive while other clients wait), all 100 connections are served again, at the thread pool's throughput, and a single connection keeps the keep-alive speed. With HTTPS (stage 8), a single keep-alive connection still serves about 34,000 requests/s for 1 KiB files (15% less than plain HTTP), but a new TLS handshake for every request cuts 1 KiB throughput at 10 connections from about 78,000 to about 11,800 requests/s, and large files lose 24–32% to encryption.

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
- Note: until keep-alive was added in stage 7, the server sends `Connection: close`, so wrk opens a new TCP connection for every request

## How to run

These are the steps for the current server (HTTPS, thread pool). Stage 6 was run with the single-threaded server on core 0.

1. Build Release:
   ```
   cmake -B build-release -DCMAKE_BUILD_TYPE=Release
   cmake --build build-release
   ```
2. Make the test files (once):
   ```
   mkdir -p www/bench
   head -c 1K /dev/urandom > www/bench/1k.bin
   head -c 100K /dev/urandom > www/bench/100k.bin
   head -c 10M /dev/urandom > www/bench/10m.bin
   ```
3. Start the server, one worker per performance core: `taskset -c 0,2,4,6 ./build-release/server --threads 4 > /dev/null`
4. In another terminal, run the benchmark: `./bench/run.sh <label>` (about 18 minutes; wrk runs on CPUs 8-11; `--quick` checks the script in under two minutes)
5. Make the tables: `python3 bench/summarize.py bench/results/<label>`
6. Paste the tables into this file.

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

## Stage 7: keep-alive

The server now keeps a connection open after a response and reads the next request on it. HTTP/1.1 connections stay open unless the client sends `Connection: close`. HTTP/1.0 connections stay open only with `Connection: keep-alive`. A worker stays with its connection until the client closes it, sends `Connection: close`, sends an invalid request, pipelines a request, or sends nothing for 5 s.

Changes from the thread-pool run:

- Date: 2026-12-19
- Commit measured: e610b5d
- Server started with the same command: `taskset -c 0,2,4,6 ./build-release/server --threads 4 > /dev/null`
- wrk reuses each connection for many requests, because the server no longer sends `Connection: close`

Everything else is as in the thread-pool run.

**Read the 10, 50 and 100 connection rows as 4 connections.** A worker serves one connection until it ends, and wrk never ends its connections. So 4 of wrk's connections are served for the whole run, and the others wait in the queue with no answer. wrk counts a timeout only when a late response arrives, so these requests don't appear as errors. Throughput × median latency gives about 4 requests in progress in every row from 10 connections on (for example, 126,420 requests/s × 0.03 ms ≈ 3.8). A separate check confirms it: with 4 keep-alive connections busy, a 5th client waited until one of them closed.

### 1 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 40267 | 43.4 | 0.02 ms | 0.03 ms | 0.03 ms | 0 |
| 10 | 123207 | 132.7 | 0.03 ms | 0.03 ms | 0.05 ms | 0 |
| 50 | 125334 | 134.9 | 0.03 ms | 0.03 ms | 0.04 ms | 0 |
| 100 | 126420 | 136.1 | 0.03 ms | 0.03 ms | 0.04 ms | 0 |

### 100 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 7506 | 733.8 | 0.13 ms | 0.14 ms | 0.14 ms | 0 |
| 10 | 22469 | 2201.6 | 0.18 ms | 0.18 ms | 0.19 ms | 0 |
| 50 | 22490 | 2201.6 | 0.18 ms | 0.18 ms | 0.19 ms | 0 |
| 100 | 22500 | 2201.6 | 0.18 ms | 0.18 ms | 0.20 ms | 0 |

### 10 MiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 96 | 952.3 | 10.43 ms | 10.67 ms | 10.98 ms | 0 |
| 10 | 278 | 2785.3 | 14.33 ms | 14.75 ms | 16.09 ms | 0 |
| 50 | 256 | 2560.0 | 14.20 ms | 16.32 ms | 16.81 ms | 0 |
| 100 | 268 | 2672.6 | 13.99 ms | 16.14 ms | 16.71 ms | 0 |

### Compared with the thread-pool run

At 1 connection, the only row where both runs served every connection:

| File | Thread pool (req/s) | Keep-alive (req/s) | Change |
|---|---|---|---|
| 1 KiB | 19155 | 40267 | 2.1× |
| 100 KiB | 3950 | 7506 | 1.9× |
| 10 MiB | 84 | 96 | 1.1× |

### Observations

- **Reusing the connection doubles small-file throughput.** At 1 connection, there is no new TCP connection, `accept()` or handover to a worker for each request. 1 KiB goes from 19,155 to 40,267 requests/s, and 100 KiB from 3,950 to 7,506. 10 MiB gains only 14%, because copying 10 MiB costs far more than setting up a connection.
- **The 100 KiB single-connection drop is gone.** In the thread-pool run, 100 KiB at 1 connection fell to 3,950 requests/s. With keep-alive and the same wrk setup it is 7,506, and the three runs agree (7,430–7,520). This suggests the drop came from setting up a connection per request with wrk on the slower cores.
- **4 connections reach the thread pool's limit for large files.** 100 KiB stays at about 22,500 requests/s (2,200 MB/s) and 10 MiB at 256–278 requests/s (2,560–2,790 MB/s), the same as the thread-pool run at 100 connections. 1 KiB reaches about 126,000 requests/s on 4 connections, against 94,000 on 100 connections without keep-alive.
- **More keep-alive clients than workers leave the rest waiting.** A client that keeps sending holds its worker for as long as it likes, and an idle one holds it for up to 5 s. Ways to fix this: close idle connections sooner, limit the requests per connection, or use an event loop that doesn't tie a thread to a connection.
- **Errors:** none in any of the 36 runs. Requests that were never answered aren't counted (see above).

## Stage 7: keep-alive after the starvation fix

Two changes stop a keep-alive connection from holding a worker while other clients wait:

- After the first response, an idle keep-alive connection is closed after 2 s instead of 5 s.
- When other connections are waiting in the queue, the server answers with `Connection: close`, so the worker moves on to the next client.

Changes from the keep-alive run:

- Date: 2026-12-19
- Commit measured: 81db98e (the fix is a1ebddc; 81db98e only changes the README)
- Server started with the same command: `taskset -c 0,2,4,6 ./build-release/server --threads 4 > /dev/null`

Everything else is as in the thread-pool run.

### 1 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 40316 | 43.4 | 0.02 ms | 0.03 ms | 0.03 ms | 0 |
| 10 | 86455 | 92.7 | 0.05 ms | 0.06 ms | 0.09 ms | 0 |
| 50 | 96170 | 103.1 | 0.21 ms | 0.38 ms | 0.46 ms | 0 |
| 100 | 96253 | 103.2 | 0.45 ms | 0.79 ms | 0.93 ms | 0 |

### 100 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 7567 | 739.8 | 0.13 ms | 0.14 ms | 0.14 ms | 0 |
| 10 | 21844 | 2140.2 | 0.31 ms | 0.41 ms | 0.73 ms | 0 |
| 50 | 22681 | 2222.1 | 2.06 ms | 2.12 ms | 2.20 ms | 0 |
| 100 | 22481 | 2201.6 | 4.39 ms | 4.50 ms | 4.60 ms | 0 |

### 10 MiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 96 | 952.3 | 10.43 ms | 10.64 ms | 10.97 ms | 0 |
| 10 | 262 | 2621.4 | 30.35 ms | 31.95 ms | 33.39 ms | 0 |
| 50 | 266 | 2662.4 | 178.32 ms | 184.19 ms | 193.18 ms | 0 |
| 100 | 263 | 2631.7 | 373.43 ms | 386.19 ms | 405.43 ms | 0 |

### Compared with the earlier runs

At 100 connections:

| File | Thread pool, no keep-alive | Keep-alive, before the fix | Keep-alive, after the fix |
|---|---|---|---|
| 1 KiB | 94276 req/s, p50 0.43 ms | 126420 req/s, p50 0.03 ms (4 connections served) | 96253 req/s, p50 0.45 ms |
| 100 KiB | 22626 req/s, p50 4.37 ms | 22500 req/s, p50 0.18 ms (4 connections served) | 22481 req/s, p50 4.39 ms |
| 10 MiB | 266 req/s, p50 369 ms | 268 req/s, p50 13.99 ms (4 connections served) | 263 req/s, p50 373 ms |

At 1 connection, requests/s: 1 KiB 40316, 100 KiB 7567, 10 MiB 96, the same as before the fix (40267, 7506, 96).

### Observations

- **Every connection is served again.** Throughput × median latency now gives about 98 requests in progress for 100 KiB and 10 MiB at 100 connections (for example, 263 requests/s × 373 ms ≈ 98), against about 4 before the fix. The latencies now include the wait for a worker, so they match the thread-pool run instead of looking 100 times better.
- **With more connections than workers, keep-alive is almost never used.** There is nearly always a connection waiting in the queue, so most responses say `Connection: close`. Throughput at 50 and 100 connections is the same as the thread pool without keep-alive (within 2%). 1 KiB at 10 connections is 10% higher (86,455 against 78,283 requests/s), so some connections are still reused when the queue is briefly empty.
- **A single connection keeps the keep-alive gain.** With no other clients, nothing is waiting, so the connection stays open: 1 KiB stays at about 40,000 requests/s, 2.1× the thread pool without keep-alive.
- **1 KiB still shows the gap between throughput and latency** seen in the thread-pool run (100 ÷ 96,253 requests/s ≈ 1.04 ms per request against a median of 0.45 ms). Connections are opened and closed for each request again, so wrk's connection setup is back in the measurement.
- **Errors:** none in any of the 36 runs.

## Stage 8: TLS

The server now serves HTTPS only. Each worker does the TLS handshake for its connection, then reads and writes through OpenSSL. Plain HTTP is refused.

Changes from the keep-alive run after the starvation fix:

- Date: 2026-12-19
- Commit measured: 4cee3c1
- OpenSSL (server): 4.1.0, 23 Oct 2026
- TLS negotiated by curl: TLS 1.3, `TLS_AES_256_GCM_SHA384`, key exchange `X25519MLKEM768`, signature `RSASSA-PSS`
- wrk is built with its own bundled OpenSSL 1.1.1i, which supports TLS 1.3 but not `X25519MLKEM768`, so wrk's handshakes use a different key exchange than curl's
- Certificate: from mkcert, in `certs/`
- URLs are `https://`; everything else matches stage 7 (same server command, wrk on CPUs 8-11 with `-t4`, or `-t1` at 1 connection)

### 1 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 34398 | 37.0 | 0.03 ms | 0.03 ms | 0.03 ms | 0 |
| 10 | 11824 | 12.7 | 0.05 ms | 0.05 ms | 0.11 ms | 0 |
| 50 | 10435 | 11.2 | 0.07 ms | 0.19 ms | 0.29 ms | 0 |
| 100 | 9909 | 10.6 | 0.11 ms | 0.21 ms | 0.36 ms | 0 |

### 100 KiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 205 | 20.0 | 6.03 ms | 35.96 ms | 41.37 ms | 0 |
| 10 | 7024 | 686.6 | 0.26 ms | 0.28 ms | 14.64 ms | 0 |
| 50 | 6784 | 663.2 | 0.52 ms | 0.84 ms | 1.14 ms | 0 |
| 100 | 6290 | 614.9 | 0.84 ms | 1.32 ms | 1.76 ms | 0 |

### 10 MiB

| Connections | Req/s | MB/s | p50 | p90 | p99 | Errors |
|---|---|---|---|---|---|---|
| 1 | 73 | 730.5 | 13.61 ms | 13.97 ms | 14.47 ms | 0 |
| 10 | 177 | 1771.5 | 23.47 ms | 24.44 ms | 25.40 ms | 0 |
| 50 | 131 | 1300.5 | 33.44 ms | 39.17 ms | 44.09 ms | 0 |
| 100 | 101 | 1013.8 | 43.87 ms | 50.26 ms | 55.98 ms | 0 |

### Compared with plain HTTP

Plain HTTP is the stage 7 keep-alive run after the starvation fix (`bench/results/stage7-keepalive-fix`).

1 KiB:

| Connections | HTTP (req/s) | HTTPS (req/s) | HTTPS ÷ HTTP |
|---|---|---|---|
| 1 | 40316 | 34398 | 0.85 |
| 10 | 86455 | 11824 | 0.14 |

100 KiB:

| Connections | HTTP (req/s, MB/s) | HTTPS (req/s, MB/s) | HTTPS ÷ HTTP |
|---|---|---|---|
| 1 | 7567, 739.8 | 205, 20.0 | 0.03 |
| 10 | 21844, 2140.2 | 7024, 686.6 | 0.32 |

10 MiB:

| Connections | HTTP (req/s, MB/s) | HTTPS (req/s, MB/s) | HTTPS ÷ HTTP |
|---|---|---|---|
| 1 | 96, 952.3 | 73, 730.5 | 0.76 |
| 10 | 262, 2621.4 | 177, 1771.5 | 0.68 |

### Handshake cost

With keep-alive, a connection does one handshake and then many requests, so the handshake hardly shows. To measure it, every request here uses a new connection: 1 KiB, 10 connections, `-H "Connection: close"`, 3 runs of 30 s (`bench/results/stage8-tls-close/`):

```
taskset -c 8-11 wrk -t4 -c10 -d30s --latency -H "Connection: close" https://localhost:8080/bench/1k.bin
```

| | Plain HTTP (stage 7 thread pool) | HTTPS | HTTPS ÷ HTTP |
|---|---|---|---|
| Requests/s (median) | 78283 | 11835 | 0.15 |
| p50 / p99 | 0.06 ms / 0.09 ms | 0.05 ms / 0.11 ms | |

Both close the connection after every request. The three HTTPS runs agree closely (11,824–11,863).

### Observations

- **A new handshake per request costs most of the small-file throughput.** With a new connection for every request, HTTPS serves 6.6 times fewer 1 KiB requests than plain HTTP (11,835 against 78,283 requests/s). wrk's latency doesn't include the handshake, so p50 hardly changes. The 1 KiB rows at 10, 50 and 100 connections (9,900–11,800 requests/s) match this run, because the server drops keep-alive when other clients are waiting (stage 7 fix), so each request needs a new connection and a new handshake.
- **Keep-alive hides most of the handshake cost.** 1 KiB on one keep-alive connection does one handshake for the whole run and loses only 15% (34,398 against 40,316 requests/s).
- **Large files lose 24–32% to encryption.** At 10 MiB, where each request carries far more data than a handshake, throughput drops from 952 to 731 MB/s at 1 connection and from 2,621 to 1,772 MB/s at 10. It also falls as connections are added (1,772, 1,301 and 1,014 MB/s at 10, 50 and 100), which plain HTTP didn't show. The cause isn't known yet.
- **100 KiB on one connection is unexpectedly slow:** 205 requests/s, with p90 at 36 ms and p99 at 41 ms, against 7,567 requests/s over plain HTTP. curl shows the same on one connection (200 requests in 5.6 s), so it isn't caused by wrk. 1 KiB and 10 MiB on one connection don't show it. Turning off Nagle's algorithm fixes it (see [Stage 8: tuning](#stage-8-tuning)).
- **Latencies above 4 connections don't include the wait for a worker.** Throughput × median latency gives about 4 requests in progress for 10 MiB at 100 connections (101 requests/s × 43.87 ms), against about 98 over plain HTTP. With TLS, a client can't send its request until a worker has done the handshake, so the time spent waiting in the queue falls before wrk starts its latency clock. These latencies can't be compared with the plain-HTTP ones.

No errors in any of the 36 runs or the 3 `Connection: close` runs.

## Stage 8: tuning

Three experiments on the HTTPS server. Same setup as Stage 8: TLS, with a 10 s warm-up before each set and 3 runs of 30 s; the median is reported. Raw output is in `bench/results/stage8-nodelay/`, `stage8-ecdsa/` and `stage8-threads100/`. No errors in any run.

### TCP_NODELAY

The server now sets `TCP_NODELAY` on every accepted connection. OpenSSL writes a response as several TLS records with separate `send()` calls, and Nagle's algorithm can hold the last small record back until the client's delayed ACK arrives (up to about 40 ms).

| File, 1 connection | Before (stage8-tls) | After (stage8-nodelay) |
|---|---|---|
| 100 KiB | 205 req/s, p90 35.96 ms | 5542 req/s, p90 0.19 ms |
| 10 MiB | 73 req/s | 72 req/s |

100 KiB on one connection is 27 times faster, and the 36 ms tail is gone, so Nagle's algorithm was the cause of the slowdown. It is still below plain HTTP (7,567 requests/s). 10 MiB doesn't change.

### ECDSA certificate

The RSA certificate was replaced with an ECDSA one (`mkcert -ecdsa`). curl now reports the signature as `id-ecPublicKey` instead of `RSASSA-PSS`. Test: 1 KiB, 10 connections, `-H "Connection: close"`, so every request needs a handshake.

| | RSA (stage8-tls-close) | ECDSA (stage8-ecdsa) |
|---|---|---|
| Requests/s | 11835 | 11869 |
| p50 / p99 | 0.05 ms / 0.11 ms | 0.05 ms / 0.11 ms |

ECDSA doesn't help: the difference is 0.3%, within the spread between runs. (This run also has `TCP_NODELAY`.)

### More workers than connections

`--threads 100` instead of 4, with the ECDSA certificate and `TCP_NODELAY`. Test: 1 KiB, 100 connections, keep-alive.

| | 4 workers (stage8-tls) | 100 workers (stage8-threads100) |
|---|---|---|
| Requests/s | 9909 | 129842 |
| p50 / p99 | 0.11 ms / 0.36 ms | 0.75 ms / 4.70 ms |

With 100 workers, throughput is 13 times higher. With 4 workers, the result matched the `Connection: close` run, because the server drops keep-alive when clients are waiting. With a worker for every connection, nothing waits, so each connection keeps its single handshake. Throughput × median latency gives about 98 requests in progress (129,842 × 0.75 ms), so all 100 connections are served. During the runs, the server's CPUs (0, 2, 4, 6) were 100% busy and wrk's CPUs (8-11) about 55% busy (sampled for 10 s in each run, `cpu.txt`), so this run is limited by the server, not by wrk.

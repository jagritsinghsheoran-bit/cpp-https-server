# cpp-https-server

A from-scratch HTTPS server in modern C++ on Linux, exploring TCP sockets, HTTP/1.1, TLS, multithreading, and systems-level performance.

The networking and HTTP layers are written by hand on top of the POSIX socket API. Cryptography comes from an established library (OpenSSL), not a custom implementation.

## This branch

This is the `site` branch: my own deployment of the server, for jagritsheoran.dev (see [Branches](#branches)). It adds a like counter API at `/api/likes`.

- `GET /api/likes` returns `{"likes":N}`. `HEAD` gets the same headers without the body.
- `POST /api/likes` adds one like and returns the new count, also as `{"likes":N}`.
- Any other method gets `405 Method Not Allowed` with `Allow: GET, HEAD, POST`.

Answers are `application/json` with `Cache-Control: no-store`. If a like can't be saved, the request gets `500` and the count doesn't change.

The count is stored in `data/likes.txt`. Each like is saved atomically: the new count is written to `likes.txt.tmp`, then renamed over `likes.txt`. So the file always holds a whole count, never a half-written one. At startup a missing file means a count of 0, and a file that doesn't hold a number stops the server with `Corrupt counter file`.

`--data` sets the folder for `likes.txt`. The default is `data/`, relative to the current directory. The folder is created at startup if it doesn't exist; if it can't be created, the server exits. `data/` is in `.gitignore`. Keep it outside `--root`: the server doesn't check this, and a folder inside the document root would be served like any other file.

Try it with `curl` while the server runs:

```sh
curl https://localhost:8080/api/likes            # {"likes":0}
curl -X POST https://localhost:8080/api/likes    # {"likes":1}
curl -X POST https://localhost:8080/api/likes    # {"likes":2}
curl -i -X DELETE https://localhost:8080/api/likes   # 405, Allow: GET, HEAD, POST
```

## Current status

**Stage 8 complete: the server serves HTTPS only (TLS 1.2 or newer, with OpenSSL).** It is multithreaded and keeps connections alive. A thread pool serves several clients at once: with 4 worker threads on 4 cores it handles about 94,000 requests/s for small files (2.1× the single-threaded baseline) and 2.7 GB/s for large ones (4.0×) (see [Performance](#performance)). Keep-alive lets a client reuse one connection for several requests. Next is deployment.

The server parses HTTP/1.1 requests, decodes the target, and serves files from a document root (`www/` by default, or any folder given with `--root`) with the right `Content-Type`. Requests that try to leave the folder get `403`, missing and hidden files get `404`, and a client that sends nothing is dropped after 5 seconds.

## Branches

- `main` is the generic static HTTPS server. Anyone can clone it and use it.
- `site` is my own deployment of it, for jagritsheoran.dev. It adds a small like counter API (`/api/likes`), and its `www/` holds my site's frontend in place of the demo site.

Server features are developed on `main` and merged into `site`. Site-only code never goes back into `main`.

Each branch keeps its own `www/`: the demo site on `main`, my site on `site`. So `www/` on `main` is no longer changed; a change there would conflict the next time `main` is merged into `site`.

## Contents

- [Branches](#branches)
- [Quick start](#quick-start)
- [Features](#features)
- [Performance](#performance)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)
- [Code structure](#code-structure)
  - [The thread pool](#the-thread-pool)
  - [The `tls` library](#the-tls-library)
  - [The `net` library](#the-net-library)
  - [The `http` library](#the-http-library)
  - [The `files` library](#the-files-library)
- [Supported HTTP subset](#supported-http-subset)
  - [Request validation](#request-validation)
- [Serving files](#serving-files)
  - [Status codes](#status-codes)
- [Error handling](#error-handling)
- [Current limitations](#current-limitations)
- [Requirements](#requirements)
- [Build](#build)
- [Run](#run)
  - [Testing by hand](#testing-by-hand)
- [Deployment](#deployment)
- [Credits](#credits)
- [References](#references)

## Quick start

Build, from the repository root:

```sh
cmake -S . -B build
cmake --build build
```

Create a local certificate with [mkcert](https://github.com/FiloSottile/mkcert) (once). The install line is for Arch-based systems; elsewhere, use your distro's `mkcert` package:

```sh
sudo pacman -S mkcert nss
mkcert -install
mkdir -p certs && mkcert -cert-file certs/cert.pem \
  -key-file certs/key.pem localhost 127.0.0.1 ::1
```

Run:

```sh
./build/server                          # serves ./www
./build/server --root path/to/site      # serves another folder
./build/server --threads 8              # 8 worker threads
```

Then open **`https://localhost:8080`** in a browser. Details are in [Build](#build) and [Run](#run).

## Features

The server:

- checks the document root once at startup (it must exist and be a directory) and prints what it is serving and with how many threads
- resolves a bind address with `getaddrinfo()` (port `8080` by default, or the one given with `--port`; wildcard address)
- creates the listening socket in `make_listener()`: for each candidate address it creates a socket, sets `SO_REUSEADDR` so the server can restart immediately, binds and listens with a `SOMAXCONN` backlog, and moves on to the next candidate if any step fails
- reports setup failures with the system's reason, for example `Could not create listening socket: Address already in use`, and exits
- accepts clients on the main thread and logs each client's address; a failed `accept()` is logged with its reason and skipped
- serves HTTPS only: TLS 1.2 minimum, TLS 1.3 preferred; the certificate and key are loaded once at startup, the TLS handshake is done by the worker thread that handles the connection, and plain HTTP is refused (the connection is closed without a response)
- hands each connection to a thread pool: worker threads take connections from a shared queue and handle them in parallel, so a slow or idle client only occupies one worker; the number of workers defaults to the machine's hardware threads and can be set with `--threads`
- gives each client a 5-second receive timeout (`SO_RCVTIMEO`), so an idle connection can't hold the server forever
- reads each request with `read_request()`, which keeps reading decrypted data until the end of the headers (`\r\n\r\n`), however the request is split across TLS records and TCP segments
- rejects request headers larger than 8 KiB with `431 Request Header Fields Too Large`, so a client can't make the server buffer without limit
- reads the request body when there is a `Content-Length` header, up to 16 KiB; `Transfer-Encoding` (chunked bodies) gets `501 Not Implemented`, more than one `Content-Length` or one that isn't a number gets `400`, and a body over 16 KiB gets `413 Content Too Large`; each of these closes the connection
- answers the standard methods other than `GET` and `HEAD` (`POST`, `PUT`, `DELETE` and so on) with `405 Method Not Allowed` and `Allow: GET, HEAD`, then closes the connection; a method it doesn't recognise still gets `501`
- parses the request with the `http` library and answers invalid requests with the matching status code
- percent-decodes the request target and removes the query string (`/my%20page.html?v=2` → `/my page.html`)
- maps the decoded path to a file inside `www/` with `resolve_path()`, which blocks path traversal (`..`, symlinks leading out of the folder) and hidden files such as `.git/`
- serves `index.html` for `/` and for any directory
- reads the file in binary mode and sends it with a `Content-Type` chosen from its extension; `HEAD` gets the same headers without the body
- builds responses from a `Response` struct with `build_response()`, which writes the status line, the headers, a computed `Content-Length` and a `Connection` header (`keep-alive` or `close`)
- keeps the connection open for the next request: HTTP/1.1 by default, HTTP/1.0 only with `Connection: keep-alive`; it closes the connection after `Connection: close`, after an invalid request, after a pipelined request, when other clients are waiting for a worker, or when no new request arrives in time (5 s for the first request, 2 s between requests)
- owns every socket through a `FileDescriptor` RAII class, and the `getaddrinfo()` result through a `std::unique_ptr`, so both are released automatically on every path, including errors
- sends with `TlsConnection::write_all()`, which keeps writing after a partial `SSL_write()`, and ignores `SIGPIPE`, so a client that disconnects mid-send can't crash the server
- sets `TCP_NODELAY` on each connection, so the last TLS record of a response isn't held back by Nagle's algorithm

## Performance

Measured with `wrk` on a Release build (Intel Core i5-12450H: 4 performance cores with 2 threads each, 4 efficiency cores), `Connection: close`, 100 connections. Median of 3 runs of 30 s each.

| File | Single-threaded (stage 6) | Thread pool, 4 workers (stage 7) | Speed-up |
|---|---|---|---|
| 1 KiB | 45,349 req/s, p50 2.18 ms | 94,276 req/s, p50 0.43 ms | 2.1× |
| 100 KiB | 7,710 req/s, 754 MB/s | 22,626 req/s, 2,212 MB/s | 2.9× |
| 10 MiB | 66 req/s, 660 MB/s, p50 1.45 s, 47 timeouts | 266 req/s, 2,662 MB/s, p50 369 ms, no errors | 4.0× |

The single-threaded server stops gaining throughput from 10 connections on, and its latency grows in proportion to the number of connections, because requests wait in line for the one thread. With 4 workers on 4 cores, large files scale almost perfectly (4.0×): their cost is copying bytes, which the workers do in parallel. Small files reach about 2×, because the per-connection work done on the main thread (accepting, handing over to a worker) and TCP connection setup for every request now limit throughput; keep-alive targets this. Handing a connection to a worker costs about 4 µs: with a single worker, the pool reaches 38,202 req/s against 45,349 for the single-threaded server.

Full results, method and the keep-alive measurements: [docs/benchmarks.md](docs/benchmarks.md). The cost of HTTPS is measured in [Stage 8: TLS](docs/benchmarks.md#stage-8-tls).

To rerun:

```sh
cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release && cmake --build build-release
taskset -c 0,2,4,6 ./build-release/server --threads 4 > /dev/null   # terminal 1: one thread per performance core
./bench/run.sh <label>                                              # terminal 2, about 18 minutes; wrk runs on CPUs 8-11
python3 bench/summarize.py bench/results/<label>
```

The test files are random bytes in `www/bench/` (not committed): `1k.bin`, `100k.bin` and `10m.bin`.

## Project structure

```
cpp-https-server/
├── CMakeLists.txt
├── LICENSE
├── README.md
├── certs/                    # local certificate and key from mkcert (not committed)
├── bench/
│   ├── run.sh                # runs the wrk benchmark grid
│   ├── summarize.py          # turns wrk output into tables
│   └── results/              # raw wrk output, one folder per run
├── docs/
│   └── benchmarks.md         # benchmark results and observations
├── include/
│   ├── FileDescriptor.h      # RAII owner of a file descriptor (move-only)
│   ├── net.h                 # socket functions, ReadError
│   ├── http.h                # Request, Response, methods, versions, parse errors
│   ├── file_service.h        # FileError, path resolution, file reading
│   ├── thread_pool.h         # ThreadPool: worker threads and connection queue
│   └── tls.h                 # TLS context, TlsConnection, TlsIoError
├── src/
│   ├── server.cpp            # HTTP server: main(), handle_client(), option parsing
│   ├── net.cpp               # socket code (net library)
│   ├── FileDescriptor.cpp    # (net library)
│   ├── http.cpp              # request parser, response builder (http library)
│   ├── file_service.cpp      # files library
│   ├── thread_pool.cpp       # thread pool
│   └── tls.cpp               # OpenSSL setup, handshake, encrypted I/O (tls library)
└── www/                      # document root: the files the server serves
    ├── index.html
    ├── about.html
    ├── hello world.html
    ├── css/, img/
    ├── docs/
    ├── files/
    └── bench/                # benchmark test files (not committed)
```

`www/` is a demo site whose files also exercise the server: `hello world.html` (a space in the name, to test percent-decoding), `files/` (different `Content-Type`s, including an unknown one), and `docs/` (a directory served through its `index.html`).

## Roadmap

- [x] **0. Tooling**: AddressSanitizer and UndefinedBehaviorSanitizer in Debug builds
- [x] **1. Basic TCP server and client**: `socket`, `bind`, `listen`, `accept`, `connect`, `send`/`recv`, `close`
- [x] **2. Robust I/O**: echo server, `SO_REUSEADDR`, `MSG_NOSIGNAL`, `send_all()` for partial sends, per-client error handling
- [x] **3. C++ resource and error handling**: `FileDescriptor` RAII class, `std::unique_ptr` for the `getaddrinfo()` result, setup moved out of `main()`, `std::expected` error handling
- [x] **4. HTTP/1.1 subset**
  - [x] Reply with a valid HTTP response (status line, `Content-Type`, computed `Content-Length`), viewable in a browser
  - [x] Read a complete request: receive until the end of the headers, with an 8 KiB limit and a `431` response
  - [x] Parse the request line, in a separate `http` library with no socket code
  - [x] Use the parser in the server: `400`, `501` and `505` for invalid requests
  - [x] `404 Not Found` for unknown targets; `HEAD` without a body
  - [x] Parse header lines; require exactly one `Host` in HTTP/1.1
  - [x] Socket code moved out of `server.cpp` into a `net` library
- [x] **5. Static file serving**
  - [x] Percent-decode the target and drop the query string
  - [x] `Response` struct, `build_response()` and HTML error pages
  - [x] `files` library: map paths into `www/`, block path traversal and hidden files, `index.html` for directories
  - [x] Read files in binary mode; `Content-Type` from the extension; `403`, `404` and `500` for file errors
  - [x] `--root` option; the document root is checked once at startup
  - [x] 5-second receive timeout (`SO_RCVTIMEO`), so an idle client can't hold the server forever
- [x] **6. Baseline benchmark**: single-threaded throughput and latency with `wrk`; listen backlog raised to `SOMAXCONN`
- [x] **7. Concurrency**
  - [x] Thread pool: worker threads, a mutex-protected connection queue, a condition variable for idle workers
  - [x] `--threads` option; the default follows the machine's hardware threads
  - [x] Benchmarked against the single-threaded baseline
  - [x] Keep-alive: several requests per connection
- [x] **8. TLS/HTTPS**
  - [x] OpenSSL on the thread-pool server: TLS 1.2 minimum, certificate and key loaded once at startup (`--cert`, `--key`)
  - [x] `tls` library: `make_tls_context()`, `TlsConnection` for the handshake and encrypted reads and writes
  - [x] Local certificates from `mkcert`
  - [x] Benchmarked with and without TLS
- [ ] **Deployment**: a live demo on a VPS (port 443, a Let's Encrypt certificate)
  - [x] `--port` option
  - [ ] VPS, domain, Let's Encrypt certificate, systemd service

Stretch goals: an `epoll` event loop with non-blocking sockets, benchmarked against the thread pool at up to 10,000 connections; parser fuzzing, graceful shutdown, caching headers (`ETag`, `304 Not Modified`), `sendfile()`, CI, a comparison with nginx, IPv6 support.

## Code structure

The code is split into four libraries, a thread pool and the server program:

```
server.cpp   main(), handle_client()                  ← what the server does
   ├── ThreadPool  worker threads, connection queue   ← who does the work
   ├── tls    certificate, handshake, encryption      ← how bytes are protected
   ├── net    sockets: listening, reading requests    ← how bytes move
   ├── http   request parsing, response building      ← what the bytes mean
   └── files  path resolution, file reading           ← where the content comes from
```

`main()` accepts connections and submits each one to the thread pool. A worker thread runs `handle_client()`, which does the TLS handshake with `tls` and then serves the requests: it asks `net` for the request bytes, asks `http` to parse them, asks `files` for the file, and decides the response.

### The thread pool

`include/thread_pool.h` and `src/thread_pool.cpp` hold a fixed-size pool of worker threads around a queue of connections.

| Member | Job |
|---|---|
| `ThreadPool(count, handler)` | Starts `count` worker threads; `handler` is the function each worker runs for a connection (in the server: `handle_client()` with the document root) |
| `submit(fd)` | Moves a connection into the queue and wakes one sleeping worker |
| `~ThreadPool()` | Sets the stop flag, wakes all workers, lets them finish the queued connections, and joins them |

The queue holds `FileDescriptor`s, which are move-only, so each connection is owned by exactly one worker and is closed automatically when the worker is done with it. One `std::mutex` protects the queue and the stop flag; it is held only to push or pop, never while a request is being handled. Idle workers sleep on a `std::condition_variable` instead of polling. The pool knows nothing about HTTP: it only calls the handler it was given.

### The `tls` library

`include/tls.h` and `src/tls.cpp` hold all OpenSSL code.

| Function | Job |
|---|---|
| `make_tls_context(cert, key)` | Creates the server's `SSL_CTX` once at startup: TLS 1.2 minimum, loads the certificate chain and the private key, and checks that they match |
| `TlsConnection::accept(ctx, fd)` | Creates the TLS state for an accepted socket and does the handshake |
| `TlsConnection::read(buf, len)` | One `SSL_read()`: returns decrypted bytes |
| `TlsConnection::write_all(buf, len)` | An `SSL_write()` loop that handles partial writes |
| `TlsConnection::shutdown()` | Sends the TLS `close_notify` alert before the socket is closed |

Read errors are a `TlsIoError`: `Closed` (the client closed the connection), `Timeout` (the receive timeout expired) or `Failed`. The `SSL_CTX` and each `SSL` are owned by `std::unique_ptr`s, so they are freed on every path. `read_request()` and `send_response()` now read and write through a `TlsConnection` instead of the socket.

### The `net` library

`include/net.h`, `src/net.cpp` and the `FileDescriptor` class hold the socket code.

| Function | Job |
|---|---|
| `call_getaddrinfo()` | Resolves the bind address |
| `make_listener()` | Tries each candidate address (socket, `SO_REUSEADDR`, bind, listen) and returns the listening socket |
| `read_request(conn)` | Reads through a `TlsConnection` until the end of the headers, with the 8 KiB limit |
| `read_body(conn, body, length)` | Keeps reading until the body has `length` bytes; `body` starts with the bytes that came in with the headers |
| `set_receive_timeout()` | Sets `SO_RCVTIMEO`, so a read that waits too long fails with `EAGAIN` |
| `get_in_addr()` | Finds the IPv4 or IPv6 address inside a `sockaddr`, for logging |

### The `http` library

`include/http.h` and `src/http.cpp` hold all HTTP parsing and response building, with no socket code, so the HTTP logic stays separate from how bytes move.

| Function | Job |
|---|---|
| `parse_request(raw)` | Entry point: splits off the request line and the header block, then checks `Host` |
| `parse_request_line(line)` | Validates the request line and returns method, target and version |
| `parse_request_headers(block)` | Splits the header block into lines |
| `parse_request_header(line)` | Validates one header line and returns its lowercase name and trimmed value |
| `decode_target(target)` | Removes the query string and percent-decodes the target into a path |
| `status_for(error)` | Maps a parse error to its status code and reason phrase |
| `build_response(response, include_body, keep_alive)` | Turns a `Response` (status, headers, body) into the bytes to send; `include_body = false` for `HEAD`; `keep_alive` picks the `Connection` header |
| `wants_keep_alive(request)` | Whether the client wants the connection kept open, from its version and `Connection` header |
| `body_length(request)` | Checks `Transfer-Encoding` and `Content-Length` and returns the body length (0 without `Content-Length`), or the status to answer with |
| `error_response(code, reason)` | A small HTML error page with `Content-Type` and `Cache-Control: no-store` |

Parsing works on `std::string_view`, so nothing is copied until a part is known to be valid.

### The `files` library

`include/file_service.h` and `src/file_service.cpp` hold everything that touches the filesystem.

| Function | Job |
|---|---|
| `resolve_path(root, path)` | Maps a request path to a file inside the root, or refuses (see [Serving files](#serving-files)) |
| `read_file(path)` | Reads the whole file in binary mode |
| `get_content_type(path)` | `Content-Type` from the file extension |

## Supported HTTP subset

The server implements a deliberate subset of HTTP/1.1 ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)), suited to a static file server.

| Feature | Supported |
|---|---|
| Methods | `GET`, `HEAD` (the two that RFC 9110 requires). The other standard methods are recognised and answered with `405` and `Allow: GET, HEAD`. Unknown methods get `501` |
| Versions | `HTTP/1.1` and `HTTP/1.0`; `HTTP/1.2` to `HTTP/1.9` are treated as `HTTP/1.1` |
| Request target | Origin form only (must start with `/`); percent-decoded once; the query string is ignored |
| Headers | Parsed and validated; names are case-insensitive |
| `Host` | Exactly one required in HTTP/1.1 requests; optional in HTTP/1.0 |
| Request bodies | Read when `Content-Length` is given, up to 16 KiB. Chunked bodies (`Transfer-Encoding`) are not supported and get `501` |
| Connections | Keep-alive: HTTP/1.1 by default, HTTP/1.0 with `Connection: keep-alive`; `Connection: close` ends it. Pipelining is not supported: the server answers the first request and closes |
| Header size | Up to 8 KiB |
| Transport | HTTPS only (TLS 1.2 or newer); plain HTTP is refused |

### Request validation

`parse_request()` checks, in order:

1. **Request line**: exactly `METHOD SP target SP version` (RFC 9112 section 3), with single spaces and no empty parts.
2. **Method**: one of the ten standard methods, matched case-sensitively (`get` is not `GET`).
3. **Target**: starts with `/`.
4. **Version**: a recognised HTTP version.
5. **Each header line** (RFC 9112 section 5): contains a colon; no whitespace at the start of the line or between the name and the colon; no stray `\r` or `\n`. The value is trimmed of spaces and tabs at both ends only, and the name is stored in lowercase.
6. **`Host`**: exactly one in an HTTP/1.1 request (RFC 9112 section 3.2).

Before the headers are checked, `decode_target()` turns the target into a path: anything after `?` is removed, a `#` is rejected, and each `%XX` is decoded once. A `%` not followed by two hex digits, or one that decodes to a null byte, is a `400`.

## Serving files

`resolve_path(root, path)` turns a decoded request path into a file inside the document root (`www/`), or refuses:

1. The path is split at `/`. A `..` segment is refused with `403`; a segment starting with `.` (hidden files, `.git/`) gets `404`, so the server doesn't reveal that it exists.
2. The leading `/` is removed before joining with the root. (Joining `www` with an absolute path such as `/etc/passwd` would replace the root.)
3. The joined path is made canonical with `std::filesystem::weakly_canonical()`, which resolves `.`, `..` and symlinks, and must still be inside the canonical root (checked with `std::filesystem::relative()`). This catches a symlink inside `www/` that points elsewhere: `403`.
4. A path that doesn't exist is `404`. A directory is served as its `index.html`, checked against the root again.
5. Anything that isn't a regular file (a directory without `index.html`, a device, a socket) is `403`.

Every filesystem call uses the `std::error_code` overload, so a problem such as a folder without read permission or a name longer than 255 bytes becomes a `404` instead of an exception that would stop the server.

`read_file()` reads the whole file in binary mode, byte for byte, so images and other binary files arrive intact. `get_content_type()` picks the `Content-Type` from the extension of the resolved file, case-insensitively:

| Extension | `Content-Type` |
|---|---|
| `.html`, `.htm` | `text/html; charset=utf-8` |
| `.css` | `text/css; charset=utf-8` |
| `.js` | `text/javascript; charset=utf-8` |
| `.json` | `application/json` |
| `.txt` | `text/plain; charset=utf-8` |
| `.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.ico` | the matching `image/...` type |
| `.pdf` | `application/pdf` |
| `.xml` | `application/xml` |
| `.woff2` | `font/woff2` |
| anything else | `application/octet-stream` (the browser downloads it instead of displaying it) |

### Status codes

| Status | When |
|---|---|
| `200 OK` | `GET` or `HEAD` for a file inside `www/` |
| `400 Bad Request` | Malformed request line, target or version; bad percent-encoding; malformed header; missing or duplicate `Host`; more than one `Content-Length`, or one that isn't a number |
| `403 Forbidden` | Path traversal (`..`, or a symlink leading outside `www/`); a directory without `index.html` |
| `404 Not Found` | No such file; hidden files and folders (names starting with `.`) |
| `405 Method Not Allowed` | A standard method other than `GET` and `HEAD`; the response has `Allow: GET, HEAD` |
| `413 Content Too Large` | A `Content-Length` over 16 KiB |
| `431 Request Header Fields Too Large` | Headers larger than 8 KiB |
| `500 Internal Server Error` | A file was found but could not be read |
| `501 Not Implemented` | A method the server doesn't recognise, such as `get` in lowercase; a `Transfer-Encoding` header |
| `505 HTTP Version Not Supported` | `HTTP/2.0` or `HTTP/3.0` |

`HEAD` requests get the same status line and headers as `GET`, including the same `Content-Length`, but no body.

## Error handling

Functions that can fail return `std::expected` instead of `-1`:

| Function | Success value | Error value |
|---|---|---|
| `call_getaddrinfo()` | address list (`addrinfo*`) | `getaddrinfo` code, printed with `gai_strerror()` |
| `try_candidate()`, `make_listener()` | owned `FileDescriptor` | `errno`, printed with `strerror()` |
| `make_tls_context()` | owned `SSL_CTX` | a message with OpenSSL's reason |
| `TlsConnection::accept()` | a `TlsConnection` after the handshake | a message with OpenSSL's reason |
| `TlsConnection::read()` | bytes read | `TlsIoError`: `Closed`, `Timeout` (`EAGAIN`/`EWOULDBLOCK` from the receive timeout) or `Failed` |
| `TlsConnection::write_all()` | nothing (all bytes written) | `TlsIoError::Failed` |
| `read_request()` | the request headers as a `std::string` | `ReadError`: `Closed`, `TooLarge`, `Timeout` or `RecvFailed`, mapped from `TlsIoError` |
| `read_body()` | the whole body as a `std::string` | `ReadError`: `Closed`, `Timeout` or `RecvFailed`, mapped from `TlsIoError` |
| `body_length()` | the body length | `Status`: `400`, `413` or `501` |
| `set_receive_timeout()` | nothing | `errno` |
| `parse_request()` and its helpers | `Request` (method, target, decoded path, version, headers) | `RequestParseError`, turned into a status by `status_for()` |
| `resolve_path()` | the file's canonical path | `FileError`: `Forbidden` (403) or `NotFound` (404) |
| `read_file()` | the file's contents | `FileError::ReadFailed` (500) |

Each function captures `errno` immediately after the failing call. The caller decides what an error means: setup errors end the program; a failed handshake closes the connection; on a client connection, `Closed` and `Timeout` end it silently, `TooLarge` gets a `431` response, parse errors and `body_length()` errors get their status code, a failed `read_body()` ends the connection without a response, file errors get `403`, `404` or `500`, and `RecvFailed` is logged.

## Current limitations

- HTTPS only: there is no plain-HTTP port and no redirect from `http://` to `https://` yet.
- The certificate is loaded once at startup, so the server must be restarted after the certificate is renewed.
- Each worker stays with one connection until it ends. To limit how long other clients wait, an idle keep-alive connection is closed after 2 s between requests (the first request still gets 5 s), and when other connections are waiting in the queue, the server answers the current request with `Connection: close` so the worker moves on. A waiting client can still wait up to 2 s for an idle connection to time out, and slow clients still hold a worker. More workers (`--threads`) raise this limit.
- The connection queue has no size limit.
- All connections are accepted by the main thread; for small files this single acceptor is now the main limit on throughput.
- Each file is read whole into memory before sending; very large files would use a lot of memory (`sendfile()` would avoid this).
- A directory requested without a trailing slash (`/docs`) is served directly instead of being redirected to `/docs/`, so relative links inside its `index.html` resolve against the wrong folder.
- Only the file types in the table above get a specific `Content-Type`.
- Pipelined requests (a second request sent before the first answer arrives) are not supported: the server answers the first one and closes the connection.
- The server listens on IPv4 only: the first candidate address (`0.0.0.0`) succeeds and the loop stops. Clients that try `::1` first, such as `telnet localhost`, see one "Connection refused" before falling back to `127.0.0.1`.
- Header names are checked for whitespace but not against the full set of characters RFC 9110 allows in a field name.
- A rejected oversized request is closed while some of its data is still unread, so the client may see "connection reset" instead of the `431` or `413` response.

## Requirements

- Linux (the code uses the POSIX socket API)
- A C++23 compiler (developed with Clang)
- CMake 3.20 or newer
- OpenSSL 3.0 or newer, with its development files (`openssl` on Arch-based systems, `libssl-dev` on Debian and Ubuntu)
- `mkcert` for a local certificate: `sudo pacman -S mkcert nss` on Arch-based systems
- `curl` and the `openssl` command-line tool for testing
- For benchmarks: `wrk` (from the AUR: `paru -S wrk`), `taskset` and Python 3

## Build

From the repository root:

```sh
cmake -S . -B build      # once
cmake --build build      # after every change
```

This builds the `tls`, `net`, `http` and `files` libraries and the server program `build/server`, which links all four libraries.

The default build type is **Debug**: debug information, no optimisation, and AddressSanitizer plus UndefinedBehaviorSanitizer, applied to the libraries and the server. If the program reads or writes memory it shouldn't, it stops immediately with a report naming the file and line. Sanitized builds are slower and reserve a very large amount of virtual address space (shown as `VIRT` in `top`); this is expected.

For a fast build without sanitizers, for example for benchmarks, use a separate folder:

```sh
cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release
cmake --build build-release
```

The configure step also writes `compile_commands.json`, which clangd (for example the VS Code clangd extension) uses to find the headers in `include/`.

## Run

Start the server from the repository root:

```sh
./build/server                          # serves ./www with one thread per hardware thread
./build/server --root path/to/site      # serves another folder
./build/server --threads 8              # 8 worker threads
./build/server --threads 8 --root site  # options can come in any order
./build/server --cert my.pem --key my-key.pem  # another certificate
./build/server --port 8443                # another port
```

`--cert` and `--key` default to `certs/cert.pem` and `certs/key.pem`. A missing certificate or key, or a key that doesn't match the certificate, stops the server at startup with `TLS setup failed: ...` and OpenSSL's reason.

`--port` defaults to `8080`. Ports below 1024 (such as 443) normally need root; see [Deployment](#deployment) for running on 443 without it. A port that isn't a number stops the server at startup. Numbers outside 1 to 65535 aren't checked yet: they wrap around to another port (99999 becomes 34463), and `0` picks a random free port.

`--threads` accepts 1 to 1024; the default is `std::thread::hardware_concurrency()` (the number of hardware threads), or 4 if that is unknown. More threads than cores can help when workers spend time waiting on slow clients. With HTTPS and keep-alive this matters most: when every worker is busy, the server closes keep-alive connections so waiting clients get a turn, and each of them then pays a new TLS handshake. On a machine with 1 or 2 CPUs (a small VPS), start it with `--threads 32` or so; idle workers cost almost nothing (see [Stage 8: tuning](docs/benchmarks.md#stage-8-tuning)).

At startup the server resolves the document root to an absolute path and prints it with the thread count (`Serving /home/.../www with 12 threads on https://localhost:8080`, with the port given). If the folder doesn't exist or isn't a directory, it prints `Document root not found` and exits. Because `www` is relative to the current directory, running `./server` from inside `build/` fails with that message instead of silently answering every request with `404`.

Build and start in one step, so a failed build never leaves you testing the old binary:

```sh
cmake --build build && ./build/server
```

Then open **`https://localhost:8080`** in a browser; it serves `www/index.html`. Any other file in `www/` is at its own path, for example `https://localhost:8080/css/style.css`. Include the port and `https://`; a plain `http://` request gets no response.

To see the exact request and response, use `curl`:

```sh
curl -v https://localhost:8080       # GET
curl -I https://localhost:8080       # HEAD: headers only
```

`curl -v` also shows the TLS version and cipher. Lines starting with `>` are the request curl sent; lines starting with `<` are the server's status line and headers.

### Testing by hand

`curl` checks status codes and headers. `--path-as-is` stops curl from removing the `..` itself before sending. For raw requests, `openssl s_client` opens a TLS connection and sends whatever it reads; `printf` supplies the `\r\n` line endings that HTTP requires (shown for `sh`/`bash`).

```sh
# 200: status line and headers, then the page
curl -i https://localhost:8080/

# headers only
curl -I https://localhost:8080/css/style.css

# 404: missing file
curl -s -o /dev/null -w '%{http_code}\n' https://localhost:8080/nope.html

# 403: path traversal
curl -s -o /dev/null -w '%{http_code}\n' --path-as-is \
  https://localhost:8080/../CMakeLists.txt

# 501: raw request with a lowercase method
printf 'get / HTTP/1.1\r\nHost: x\r\n\r\n' |
  openssl s_client -connect localhost:8080 -quiet 2>/dev/null | head -1

# idle connection: send nothing, the server closes it after 5 s
openssl s_client -connect localhost:8080 -quiet
```

The same pattern works for any request: change the request line or headers to try the other status codes (`400`, `431`, `505`), listed in [Status codes](#status-codes).

Stop the server with `Ctrl+C`. (`Ctrl+Z` only suspends it, and a suspended server keeps its port busy.)

## Deployment

The server is meant to run on a small Linux VPS. Planned setup (not live yet):

- Ubuntu or Debian, with GCC 14 or newer (`std::ranges::to` needs it), CMake and the OpenSSL development files; a Release build
- a domain pointing at the VPS, and a Let's Encrypt certificate from `certbot certonly --standalone -d <domain>` (it uses port 80 for a moment, which this server doesn't use)
- port 443 without running as root: `sudo setcap 'cap_net_bind_service=+ep' ./build-release/server`, then `--port 443 --cert /etc/letsencrypt/live/<domain>/fullchain.pem --key /etc/letsencrypt/live/<domain>/privkey.pem`
- `--threads 32` on a 1-2 CPU machine (see [Run](#run))
- a systemd service that starts the server at boot as a normal user and restarts it if it stops
- port 443 open in the firewall (`ufw` and the provider's panel)
- certificates last 90 days; certbot renews them automatically, and the server must be restarted after a renewal because it loads the certificate at startup

## Credits

The site's frontend in `www/`, the benchmark scripts in `bench/` and the results write-up in `docs/benchmarks.md` were generated with Claude (Anthropic). The server code and the benchmark method are my own.

## References

- [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/html/)
- [Linux man pages](https://man7.org/linux/man-pages/): `socket(2)`, `bind(2)`, `listen(2)`, `accept(2)`, `connect(2)`, `send(2)`, `recv(2)`, `getaddrinfo(3)`, `tcp(7)`
- Michael Kerrisk, *The Linux Programming Interface*, chapters 56–61 (sockets) and 63 (I/O models)
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics) and [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) (HTTP/1.1)

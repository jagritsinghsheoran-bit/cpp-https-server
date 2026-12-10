# cpp-https-server

A from-scratch HTTPS server in modern C++ on Linux, exploring TCP sockets, HTTP/1.1, TLS, multithreading, and systems-level performance.

The networking and HTTP layers are written by hand on top of the POSIX socket API. Cryptography will come from an established library (OpenSSL), not a custom implementation.

## Current status

**Stage 4 complete: the server parses HTTP/1.1 requests.** It reads complete requests, validates the request line and headers against RFC 9112, and answers with the right status code: `200` for its page, `404` for unknown targets, and `400`, `501` or `505` for invalid requests. `HEAD` is supported, and the parser has unit tests.

The server:

- resolves a bind address with `getaddrinfo()` (port `8080`, wildcard address)
- creates the listening socket in `make_listener()`: for each candidate address it creates a socket, sets `SO_REUSEADDR` so the server can restart immediately, binds and listens, and moves on to the next candidate if any step fails
- reports setup failures with the system's reason, for example `Could not create listening socket: Address already in use`, and exits
- accepts clients one at a time and logs each client's address; a failed `accept()` is logged with its reason and skipped
- reads each request with `read_request()`, which keeps receiving until the end of the headers (`\r\n\r\n`), however the request is split across TCP segments
- rejects request headers larger than 8 KiB with `431 Request Header Fields Too Large`, so a client can't make the server buffer without limit
- parses the request with the `http` library and answers invalid requests with the matching status code
- serves one page at `/`; `GET` gets the page, `HEAD` gets the same headers without the body
- builds responses with `http_response()`, which writes the status line, `Content-Type`, a computed `Content-Length` and `Connection: close`, and closes the connection after each response
- owns every socket through a `FileDescriptor` RAII class, and the `getaddrinfo()` result through a `std::unique_ptr`, so both are released automatically on every path, including errors
- sends with `send_all()`, which keeps sending after a partial `send()`, and uses `MSG_NOSIGNAL` so a client that disconnects mid-send can't crash the server with `SIGPIPE`

## Supported HTTP subset

The server implements a deliberate subset of HTTP/1.1 ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)), suited to a static file server.

| Feature | Supported |
|---|---|
| Methods | `GET`, `HEAD` (the two that RFC 9110 requires). The other standard methods are recognised and answered with `501` |
| Versions | `HTTP/1.1` and `HTTP/1.0`; `HTTP/1.2` to `HTTP/1.9` are treated as `HTTP/1.1` |
| Request target | Origin form only (must start with `/`) |
| Headers | Parsed and validated; names are case-insensitive |
| `Host` | Exactly one required in HTTP/1.1 requests; optional in HTTP/1.0 |
| Request bodies | Not read (`GET` and `HEAD` have none) |
| Connections | One request per connection (`Connection: close`) |
| Header size | Up to 8 KiB |

### Request validation

`parse_request()` checks, in order:

1. **Request line**: exactly `METHOD SP target SP version` (RFC 9112 section 3), with single spaces and no empty parts.
2. **Method**: one of the ten standard methods, matched case-sensitively (`get` is not `GET`).
3. **Target**: starts with `/`.
4. **Version**: a recognised HTTP version.
5. **Each header line** (RFC 9112 section 5): contains a colon; no whitespace at the start of the line or between the name and the colon; no stray `\r` or `\n`. The value is trimmed of spaces and tabs at both ends only, and the name is stored in lowercase.
6. **`Host`**: exactly one in an HTTP/1.1 request (RFC 9112 section 3.2).

### Status codes

| Status | When |
|---|---|
| `200 OK` | `GET` or `HEAD` for `/` |
| `400 Bad Request` | Malformed request line, target or version; malformed header; missing or duplicate `Host` |
| `404 Not Found` | Any target other than `/` |
| `431 Request Header Fields Too Large` | Headers larger than 8 KiB |
| `501 Not Implemented` | Any method other than `GET` and `HEAD`, including unknown ones |
| `505 HTTP Version Not Supported` | `HTTP/2.0` or `HTTP/3.0` |

`HEAD` requests get the same status line and headers as `GET`, including the same `Content-Length`, but no body.

## Code structure

The code is split into two libraries and the server program:

```
server.cpp   main(), handle_client(), responses     ← what the server does
   ├── net   sockets: listening, sending, receiving   ← how bytes move
   └── http  request parsing                          ← what the bytes mean
```

`server.cpp` only accepts connections, asks `net` for the request bytes, asks `http` to parse them, and decides the response.

### The `net` library

`include/net.h`, `src/net.cpp` and the `FileDescriptor` class hold all socket code.

| Function | Job |
|---|---|
| `call_getaddrinfo()` | Resolves the bind address |
| `make_listener()` | Tries each candidate address (socket, `SO_REUSEADDR`, bind, listen) and returns the listening socket |
| `read_request()` | Receives until the end of the headers, with the 8 KiB limit |
| `recv_some()`, `send_all()` | One `recv()`; a `send()` loop that handles partial sends |
| `get_in_addr()` | Finds the IPv4 or IPv6 address inside a `sockaddr`, for logging |

### The `http` library

`include/http.h` and `src/http.cpp` hold all HTTP parsing, with no socket code, so the parser can be used by the server and tested on its own.

| Function | Job |
|---|---|
| `parse_request(raw)` | Entry point: splits off the request line and the header block, then checks `Host` |
| `parse_request_line(line)` | Validates the request line and returns method, target and version |
| `parse_request_headers(block)` | Splits the header block into lines |
| `parse_request_header(line)` | Validates one header line and returns its lowercase name and trimmed value |
| `status_for(error)` | Maps a parse error to its status code and reason phrase |

Parsing works on `std::string_view`, so nothing is copied until a part is known to be valid.

### Error handling

Functions that can fail return `std::expected` instead of `-1`:

| Function | Success value | Error value |
|---|---|---|
| `call_getaddrinfo()` | address list (`addrinfo*`) | `getaddrinfo` code, printed with `gai_strerror()` |
| `try_candidate()`, `make_listener()` | owned `FileDescriptor` | `errno`, printed with `strerror()` |
| `send_all()` | nothing (all bytes sent) | `errno` |
| `recv_some()` | bytes received (`0` = client closed) | `errno` |
| `read_request()` | the request headers as a `std::string` | `ReadError`: `Closed`, `TooLarge`, or `RecvFailed` with its `errno` |
| `parse_request()` and its helpers | `Request` (method, target, version, headers) | `RequestParseError`, turned into a status by `status_for()` |

Each function captures `errno` immediately after the failing call. The caller decides what an error means: setup errors end the program; on a client connection, `Closed` ends it silently, `TooLarge` gets a `431` response, parse errors get their status code, and `RecvFailed` is logged.

### The client

`src/client.cpp` is the stage 1 client: it connects to `localhost:8080` and prints the first data it receives. It is kept for reference; testing uses `curl`, a browser and `nc`.

### Current limitations

- Only one page, at `/`; serving files from a folder comes in stage 5.
- One request per connection (`Connection: close`); keep-alive comes after concurrency.
- The server is iterative: it serves one client at a time.
- The server listens on IPv4 only: the first candidate address (`0.0.0.0`) succeeds and the loop stops. Clients that try `::1` first, such as `telnet localhost`, see one "Connection refused" before falling back to `127.0.0.1`.
- Header names are checked for whitespace but not against the full set of characters RFC 9110 allows in a field name.
- A rejected oversized request is closed while some of its data is still unread, so the client may see "connection reset" instead of the `431` response.

## Requirements

- Linux (the code uses the POSIX socket API plus Linux-specific `MSG_NOSIGNAL`)
- A C++23 compiler (developed with Clang)
- CMake 3.20 or newer
- `curl` and `nc` (OpenBSD netcat) for testing: `sudo pacman -S curl openbsd-netcat` on Arch-based systems

## Build

From the repository root:

```sh
cmake -S . -B build      # once
cmake --build build      # after every change
```

This builds the `net` and `http` libraries, the two programs `build/server` and `build/client`, and the test program `build/http_test`. The server links both libraries; the tests link `http`.

### Tests

```sh
cmake --build build && ctest --test-dir build --output-on-failure
```

`tests/http_test.cpp` checks the parser directly, without sockets: valid and invalid request lines, single header lines (trimming, lowercase names, whitespace rules), and the `Host` rules. Every rule in [Request validation](#request-validation) has at least one test case. The tests are built with the same warnings and sanitizers as the server, so a parser that reads out of bounds on an odd input fails the test run.

The default build type is **Debug**: debug information, no optimisation, and AddressSanitizer plus UndefinedBehaviorSanitizer, applied to the library and both programs. If the program reads or writes memory it shouldn't, it stops immediately with a report naming the file and line. Sanitized builds are slower and reserve a very large amount of virtual address space (shown as `VIRT` in `top`); this is expected.

For a fast build without sanitizers, for example for benchmarks, use a separate folder:

```sh
cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release
cmake --build build-release
```

The configure step also writes `compile_commands.json`, which clangd (for example the VS Code clangd extension) uses to find the headers in `include/`.

## Run

Start the server in one terminal:

```sh
./build/server
```

Then open **`http://localhost:8080`** in a browser. Include the port, and type `http://` explicitly so the browser doesn't try HTTPS.

To see the exact request and response, use `curl`:

```sh
curl -v http://localhost:8080        # GET
curl -I http://localhost:8080        # HEAD: headers only
```

Lines starting with `>` are the request curl sent; lines starting with `<` are the server's status line and headers.

### Testing by hand

Typing into `nc` sends `\n`, not the `\r\n` that HTTP requires, so these tests use `printf` (shown for `sh`/`bash`; `| head -1` prints just the status line):

```sh
# valid requests → 200
printf 'GET / HTTP/1.1\r\nHost: x\r\n\r\n'             | nc -N localhost 8080 | head -1
printf 'GET / HTTP/1.1\r\nhOsT: x\r\n\r\n'             | nc -N localhost 8080 | head -1
printf 'GET / HTTP/1.0\r\n\r\n'                        | nc -N localhost 8080 | head -1

# request line → 501, 400, 505
printf 'get / HTTP/1.1\r\nHost: x\r\n\r\n'             | nc -N localhost 8080 | head -1
printf 'GET  / HTTP/1.1\r\nHost: x\r\n\r\n'            | nc -N localhost 8080 | head -1
printf 'GET / HTTP/2.0\r\nHost: x\r\n\r\n'             | nc -N localhost 8080 | head -1

# headers → 400
printf 'GET / HTTP/1.1\r\n\r\n'                        | nc -N localhost 8080 | head -1
printf 'GET / HTTP/1.1\r\nHost: a\r\nHost: b\r\n\r\n'  | nc -N localhost 8080 | head -1
printf 'GET / HTTP/1.1\r\nHost : x\r\n\r\n'            | nc -N localhost 8080 | head -1

# targets and methods → 404, 501
printf 'GET /nope HTTP/1.1\r\nHost: x\r\n\r\n'         | nc -N localhost 8080 | head -1
printf 'DELETE / HTTP/1.1\r\nHost: x\r\n\r\n'          | nc -N localhost 8080 | head -1

# request split into two pieces → still 200
(printf 'GET / HT'; sleep 1; printf 'TP/1.1\r\nHost: x\r\n\r\n') | nc -N localhost 8080 | head -1

# headers that never end → 431 at 8 KiB
head -c 20000 /dev/zero | tr '\0' 'a' | nc -N localhost 8080 | head -1
```

Stop the server with `Ctrl+C`. (`Ctrl+Z` only suspends it, and a suspended server keeps port 8080 busy.)

## Project structure

```
cpp-https-server/
├── CMakeLists.txt
├── README.md
├── include/
│   ├── FileDescriptor.h      # RAII owner of a file descriptor (move-only)
│   ├── net.h                 # socket functions, ReadError
│   └── http.h                # Request, Header, methods, versions, parse errors
├── src/
│   ├── server.cpp            # HTTP server: main(), handle_client(), responses
│   ├── net.cpp               # socket code (net library)
│   ├── FileDescriptor.cpp    # (net library)
│   ├── http.cpp              # request parser (http library)
│   └── client.cpp            # stage 1 TCP client
└── tests/
    └── http_test.cpp         # parser unit tests, run with ctest
```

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
  - [x] Unit tests for the parser (CTest)
  - [x] Socket code moved out of `server.cpp` into a `net` library
- [ ] **5. Static file serving**: path-traversal protection and timeouts
- [ ] **6. Baseline benchmark**: single-threaded throughput and latency
- [ ] **7. Concurrency**: a thread pool, benchmarked; an `epoll` event loop for 10,000 concurrent connections, benchmarked against it
- [ ] **8. TLS/HTTPS**: OpenSSL, built on the chosen concurrency model
- [ ] **9. Hardening and final results**: parser fuzzing, graceful close of rejected requests, CI, final benchmarks compared with nginx, write-up

Stretch goals: IPv6 support, a `/status` page, `io_uring`, a reverse proxy, WebSockets, macOS support.

## References

- [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/html/)
- [Linux man pages](https://man7.org/linux/man-pages/): `socket(2)`, `bind(2)`, `listen(2)`, `accept(2)`, `connect(2)`, `send(2)`, `recv(2)`, `getaddrinfo(3)`, `tcp(7)`
- Michael Kerrisk, *The Linux Programming Interface*, chapters 56–61 (sockets) and 63 (I/O models)
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics) and [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) (HTTP/1.1)

# cpp-https-server

A from-scratch HTTPS server in modern C++ on Linux, exploring TCP sockets, HTTP/1.1, TLS, multithreading, and systems-level performance.

The networking and HTTP layers are written by hand on top of the POSIX socket API. Cryptography will come from an established library (OpenSSL), not a custom implementation.

## Current status

**Stage 4 in progress: the server speaks HTTP/1.1.** It reads complete requests and answers with valid HTTP responses that a browser can display. A request-line parser now exists as a separate library; connecting it to the server is the next step, so for now every valid request still gets the same page.

The server:

- resolves a bind address with `getaddrinfo()` (port `8080`, wildcard address)
- creates the listening socket in `make_listener()`: for each candidate address it creates a socket, sets `SO_REUSEADDR` so the server can restart immediately, binds and listens, and moves on to the next candidate if any step fails
- reports setup failures with the system's reason, for example `Could not create listening socket: Address already in use`, and exits
- accepts clients one at a time and logs each client's address; a failed `accept()` is logged with its reason and skipped
- reads each request with `read_request()`, which keeps receiving until the end of the headers (`\r\n\r\n`), however the request is split across TCP segments
- rejects request headers larger than 8 KiB with `431 Request Header Fields Too Large`, so a client can't make the server buffer without limit
- replies with `200 OK` and a small HTML page, built by `http_response()`, which writes the status line, `Content-Type`, a computed `Content-Length` and `Connection: close`
- closes the connection after each response
- owns every socket through a `FileDescriptor` RAII class, and the `getaddrinfo()` result through a `std::unique_ptr`, so both are released automatically on every path, including errors
- sends with `send_all()`, which keeps sending after a partial `send()`, and uses `MSG_NOSIGNAL` so a client that disconnects mid-send can't crash the server with `SIGPIPE`

### The HTTP parser

`include/http.h` and `src/http.cpp` form the `http` library: HTTP parsing with no socket code, so it can be used by the server and tested on its own.

`parse_request_line()` checks a request line of the form `METHOD SP target SP version` (RFC 9112 section 3), working on `std::string_view` so nothing is copied until the line is known to be valid. It returns a `Request` or a `RequestParseError`:

| Error | When | Status it will map to |
|---|---|---|
| `BadRequestLine` | not exactly two single spaces, or an empty part | `400 Bad Request` |
| `BadTarget` | target doesn't start with `/` | `400 Bad Request` |
| `BadVersion` | version not recognised | `400 Bad Request` |
| `UnknownMethod` | method isn't one of the ten standard methods (names are case-sensitive, so `get` is unknown) | `501 Not Implemented` |
| `UnsupportedVersion` | `HTTP/2.0` or `HTTP/3.0` | `505 HTTP Version Not Supported` |

All ten standard methods are recognised (`GET`, `HEAD`, `POST`, `PUT`, `DELETE`, `PATCH`, `OPTIONS`, `TRACE`, `CONNECT`, `QUERY`); the server will implement only `GET` and `HEAD`, the two that RFC 9110 requires. `HTTP/1.0` and `HTTP/1.1` are accepted, and `HTTP/1.2` to `HTTP/1.9` are treated as `HTTP/1.1`.

### Error handling

Functions that can fail return `std::expected` instead of `-1`:

| Function | Success value | Error value |
|---|---|---|
| `call_getaddrinfo()` | address list (`addrinfo*`) | `getaddrinfo` code, printed with `gai_strerror()` |
| `try_candidate()`, `make_listener()` | owned `FileDescriptor` | `errno`, printed with `strerror()` |
| `send_all()` | nothing (all bytes sent) | `errno` |
| `recv_some()` | bytes received (`0` = client closed) | `errno` |
| `read_request()` | the request headers as a `std::string` | `ReadError`: `Closed`, `TooLarge`, or `RecvFailed` with its `errno` |
| `parse_request_line()` | `Request` (method, target, version) | `RequestParseError` (see above) |

Each function captures `errno` immediately after the failing call. The caller decides what an error means: setup errors end the program; on a client connection, `Closed` ends it silently, `TooLarge` gets a `431` response, and `RecvFailed` is logged.

### The client

`src/client.cpp` is the stage 1 client: it connects to `localhost:8080` and prints the first data it receives. It is kept for reference; testing uses `curl`, a browser and `nc`.

### Current limitations

- The request-line parser is not yet used by the server: every valid request gets the same page, whatever its method or path.
- Header lines are not parsed yet.
- One request per connection (`Connection: close`); keep-alive comes after concurrency.
- The server is iterative: it serves one client at a time.
- The server listens on IPv4 only: the first candidate address (`0.0.0.0`) succeeds and the loop stops. Clients that try `::1` first, such as `telnet localhost`, see one "Connection refused" before falling back to `127.0.0.1`.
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

This builds the `http` library and two programs, `build/server` and `build/client`. The server links the `http` library.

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
curl -v http://localhost:8080
```

Lines starting with `>` are the request curl sent; lines starting with `<` are the server's status line and headers.

### Testing request reading

Typing into `nc` sends `\n`, not the `\r\n` that HTTP requires, so these tests use `printf` (shown for `sh`/`bash`):

```sh
# complete request in one piece → 200
printf 'GET / HTTP/1.1\r\nHost: x\r\n\r\n' | nc -N localhost 8080

# request split into two pieces, one second apart → still 200
(printf 'GET / HT'; sleep 1; printf 'TP/1.1\r\nHost: x\r\n\r\n') | nc -N localhost 8080

# headers that never end → stops at 8 KiB with 431
head -c 20000 /dev/zero | tr '\0' 'a' | nc -N localhost 8080
```

Stop the server with `Ctrl+C`. (`Ctrl+Z` only suspends it, and a suspended server keeps port 8080 busy.)

## Project structure

```
cpp-https-server/
├── CMakeLists.txt
├── README.md
├── include/
│   ├── FileDescriptor.h      # RAII owner of a file descriptor (move-only)
│   └── http.h                # Request, methods, versions, parse errors
└── src/
    ├── server.cpp            # HTTP server
    ├── client.cpp            # stage 1 TCP client
    ├── FileDescriptor.cpp
    └── http.cpp              # request-line parser (the http library)
```

## Roadmap

- [x] **0. Tooling**: AddressSanitizer and UndefinedBehaviorSanitizer in Debug builds
- [x] **1. Basic TCP server and client**: `socket`, `bind`, `listen`, `accept`, `connect`, `send`/`recv`, `close`
- [x] **2. Robust I/O**: echo server, `SO_REUSEADDR`, `MSG_NOSIGNAL`, `send_all()` for partial sends, per-client error handling
- [x] **3. C++ resource and error handling**: `FileDescriptor` RAII class, `std::unique_ptr` for the `getaddrinfo()` result, setup moved out of `main()`, `std::expected` error handling
- [ ] **4. HTTP/1.1 subset**
  - [x] Reply with a valid HTTP response (status line, `Content-Type`, computed `Content-Length`), viewable in a browser
  - [x] Read a complete request: receive until the end of the headers, with an 8 KiB limit and a `431` response
  - [x] Parse the request line into a `Request`, in a separate `http` library with no socket code
  - [ ] Use the parser in the server: `400`, `501` and `505` for invalid requests
  - [ ] Parse header lines; require exactly one `Host`
  - [ ] `404 Not Found` for unknown targets, `405 Method Not Allowed` for methods other than `GET`/`HEAD`
  - [ ] Unit tests for the parser (CTest)
  - [ ] Socket code moved out of `server.cpp`
- [ ] **5. Static file serving**: path-traversal protection and timeouts
- [ ] **6. Baseline benchmark**: single-threaded throughput and latency
- [ ] **7. Concurrency**: a thread pool, benchmarked; optionally an `epoll` event loop, benchmarked against it
- [ ] **8. TLS/HTTPS**: OpenSSL, built on the chosen concurrency model
- [ ] **9. Hardening and final results**: parser fuzzing, graceful close of rejected requests, CI, final benchmarks compared with nginx, write-up

Stretch goals: IPv6 support, `io_uring`, a reverse proxy, WebSockets, macOS support.

## References

- [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/html/)
- [Linux man pages](https://man7.org/linux/man-pages/): `socket(2)`, `bind(2)`, `listen(2)`, `accept(2)`, `connect(2)`, `send(2)`, `recv(2)`, `getaddrinfo(3)`, `tcp(7)`
- Michael Kerrisk, *The Linux Programming Interface*, chapters 56–61 (sockets) and 63 (I/O models)
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics) and [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) (HTTP/1.1)

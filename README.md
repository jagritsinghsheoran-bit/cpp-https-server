# cpp-https-server

A from-scratch HTTPS server in modern C++ on Linux, exploring TCP sockets, HTTP/1.1, TLS, multithreading, and systems-level performance.

The networking and HTTP layers are written by hand on top of the POSIX socket API. Cryptography will come from an established library (OpenSSL), not a custom implementation.

## Current status

**Stage 2 nearly complete: the server is a TCP echo server.** Stage 3 is in progress: RAII ownership of sockets, and error handling with `std::expected` for the listener setup.

The server:

- resolves a bind address with `getaddrinfo()` (port `8080`, wildcard address, all interfaces)
- creates the listening socket in `make_listener()`: for each candidate address it creates a socket, sets `SO_REUSEADDR` so the server can restart immediately, binds and listens, and moves on to the next candidate if any step fails
- reports setup failures with the system's reason, for example `Could not create listening socket: Address already in use`, and exits
- accepts clients one at a time and logs each client's address
- reads from the client in a loop and sends every byte back until the client disconnects
- owns every socket through a `FileDescriptor` RAII class, and the `getaddrinfo()` result through a `std::unique_ptr`, so both are released automatically on every path, including errors
- sends with `MSG_NOSIGNAL`, so a client that disconnects mid-send can't crash the server with `SIGPIPE`

Setup functions return `std::expected` instead of `-1`: `call_getaddrinfo()` returns the address list or a `getaddrinfo` error code, and `try_candidate()` and `make_listener()` return an owned `FileDescriptor` or an `errno` value. Each kind of error is turned into a message where it is reported (`gai_strerror()` or `strerror()`).

The client (from stage 1):

- resolves `localhost` with `getaddrinfo()` and tries each address until `connect()` succeeds
- waits for data with `recv()` and prints it

The client does not send anything yet, so use `nc` to test the echo server. Updating the client to send a message and read the echo is the last part of stage 2.

There is no HTTP, TLS or concurrency yet. Each of these is added in a later stage (see the roadmap).

### Current limitations

- The server is iterative: it serves one client at a time. A second client can connect, but gets no echo until the first one disconnects.
- `send_all()` does not yet resume correctly after a partial send, and still uses `-1` return codes.
- Errors while serving a client (`accept`, `recv`, `send`) do not yet include the reason reported by the system.

## Requirements

- Linux
- A C++23 compiler (developed with Clang)
- CMake 3.20 or newer
- `nc` (OpenBSD netcat) for testing: `sudo pacman -S openbsd-netcat` on Arch-based systems

## Build

From the repository root:

```sh
cmake -S . -B build      # once
cmake --build build      # after every change
```

This produces two programs: `build/server` and `build/client`.

The configure step also writes `build/compile_commands.json`, which clangd (for example the VS Code clangd extension) uses to find the headers in `include/`.

## Run

Start the server in one terminal:

```sh
./build/server
```

Then connect from a second terminal and type a few lines. Each line comes back:

```sh
nc localhost 8080
```

Quit `nc` with `Ctrl+C`. The server logs the client's address when it connects and a message when it disconnects.

For a one-shot test that exits on its own:

```sh
echo "hello" | nc -N localhost 8080
```

Stop the server with `Ctrl+C`. (`Ctrl+Z` only suspends it, and a suspended server keeps port 8080 busy.)

## Project structure

```
cpp-https-server/
├── CMakeLists.txt
├── README.md
├── include/
│   └── FileDescriptor.h      # RAII owner of a file descriptor (move-only)
├── src/
│   ├── server.cpp            # TCP echo server
│   ├── client.cpp            # TCP stream client
│   └── FileDescriptor.cpp
├── tests/                    # automated tests (planned)
└── docs/                     # notes and design documentation
```

## Roadmap

- [ ] **0. Tooling**: sanitizers in a Debug build, `strace` and `tcpdump` for debugging, a smoke-test script
- [x] **1. Basic TCP server and client**: `socket`, `bind`, `listen`, `accept`, `connect`, `send`/`recv`, `close`
  - [x] Minimal stream server
  - [x] Minimal stream client
- [ ] **2. Robust I/O**
  - [x] Echo server: `recv` loop that handles data, disconnect (`0`) and errors (`-1`)
  - [x] `SO_REUSEADDR` for immediate restarts
  - [x] `SIGPIPE` handling (`MSG_NOSIGNAL`)
  - [x] Per-client errors end that client's connection instead of stopping the server
  - [ ] `send_all()` that resumes correctly after partial sends
  - [x] Setup error messages include the reason (`strerror`, `gai_strerror`)
  - [ ] Per-client error messages include the reason
  - [ ] Client sends a message and reads the full echo
- [ ] **3. C++ socket abstraction**
  - [x] `FileDescriptor`: move-only RAII ownership of file descriptors
  - [x] `getaddrinfo()` result owned by `std::unique_ptr` with `freeaddrinfo` as the deleter
  - [x] Setup code moved out of `main()` into `call_getaddrinfo()`, `try_candidate()` and `make_listener()`
  - [x] `std::expected` error handling for the listener setup
  - [ ] `std::expected` error handling for `send_all()` and the per-client I/O
  - [ ] Unit tests for `FileDescriptor`
- [ ] **4. HTTP/1.1 subset**: a pure, unit-tested and fuzzed request parser with size limits; valid responses
- [ ] **5. Static file serving**: path-traversal protection and timeouts
- [ ] **6. Baseline benchmark**: single-threaded throughput and latency
- [ ] **7. Concurrency**: a thread pool, benchmarked; optionally an `epoll` event loop, benchmarked against it
- [ ] **8. TLS/HTTPS**: OpenSSL, built on the chosen concurrency model
- [ ] **9. Hardening and final results**: CI, security checks, final benchmarks compared with nginx, write-up

Stretch goals: `io_uring`, a reverse proxy, WebSockets.

## References

- [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/html/)
- [Linux man pages](https://man7.org/linux/man-pages/): `socket(2)`, `bind(2)`, `listen(2)`, `accept(2)`, `connect(2)`, `send(2)`, `recv(2)`, `getaddrinfo(3)`, `tcp(7)`
- Michael Kerrisk, *The Linux Programming Interface*, chapters 56–61 (sockets) and 63 (I/O models)
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics) and [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) (HTTP/1.1)

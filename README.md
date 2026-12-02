# cpp-https-server

A from-scratch HTTPS server in modern C++ on Linux, exploring TCP sockets, HTTP/1.1, TLS, multithreading, and systems-level performance.

The networking and HTTP layers are written by hand on top of the POSIX socket API. Cryptography will come from an established library (OpenSSL), not a custom implementation.

## Current status

**The TCP foundation is complete: the server is a robust TCP echo server.** Next is stage 4, the application layer: HTTP/1.1.

The server:

- resolves a bind address with `getaddrinfo()` (port `8080`, wildcard address)
- creates the listening socket in `make_listener()`: for each candidate address it creates a socket, sets `SO_REUSEADDR` so the server can restart immediately, binds and listens, and moves on to the next candidate if any step fails
- reports setup failures with the system's reason, for example `Could not create listening socket: Address already in use`, and exits
- accepts clients one at a time and logs each client's address; a failed `accept()` is logged with its reason and skipped
- reads from the client with `recv_some()` and sends every byte back with `send_all()`, which keeps sending after a partial `send()` until all bytes are out
- ends a client's connection cleanly when the client disconnects, or when a read or send fails, logging the reason (for example `send: Broken pipe`) and then waiting for the next client
- owns every socket through a `FileDescriptor` RAII class, and the `getaddrinfo()` result through a `std::unique_ptr`, so both are released automatically on every path, including errors
- sends with `MSG_NOSIGNAL`, so a client that disconnects mid-send can't crash the server with `SIGPIPE`

### Error handling

Functions that can fail return `std::expected` instead of `-1`:

| Function | Success value | Error value |
|---|---|---|
| `call_getaddrinfo()` | address list (`addrinfo*`) | `getaddrinfo` code, printed with `gai_strerror()` |
| `try_candidate()`, `make_listener()` | owned `FileDescriptor` | `errno`, printed with `strerror()` |
| `send_all()` | nothing (all bytes sent) | `errno` |
| `recv_some()` | bytes received (`0` = client closed) | `errno` |

Each function captures `errno` immediately after the failing call. The caller decides what an error means: setup errors end the program, and errors on one client's connection end only that connection.

### The client

`src/client.cpp` is the stage 1 client: it connects to `localhost:8080` and prints the first data it receives. It does not send anything, so it is not used to test the echo server; testing uses `nc`, and later `curl` and a browser.

### Current limitations

- The server is iterative: it serves one client at a time. A second client can connect, but gets no reply until the first one disconnects.
- The server listens on IPv4 only: the first candidate address (`0.0.0.0`) succeeds and the loop stops. Clients that try `::1` first, such as `telnet localhost`, see one "Connection refused" before falling back to `127.0.0.1`.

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

The default build type is **Debug**: debug information, no optimisation, and AddressSanitizer plus UndefinedBehaviorSanitizer. If the program reads or writes memory it shouldn't, it stops immediately with a report naming the file and line. Sanitized builds are slower and reserve a very large amount of virtual address space (shown as `VIRT` in `top`); this is expected.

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

Then connect from a second terminal and type a few lines. Each line comes back:

```sh
nc localhost 8080
```

Quit `nc` with `Ctrl+C`. The server logs the client's address when it connects and a message when it disconnects.

For a one-shot test that exits on its own:

```sh
echo "hello" | nc -N localhost 8080
```

To put the server under continuous load:

```sh
yes | nc localhost 8080 > /dev/null
```

Watch it with `top -p $(pgrep -x server)`. While idle, the server should be in state `S` (sleeping) at 0% CPU.

Stop the server with `Ctrl+C`. (`Ctrl+Z` only suspends it, and a suspended server keeps port 8080 busy.)

## Project structure

```
cpp-https-server/
├── CMakeLists.txt
├── README.md
├── include/
│   └── FileDescriptor.h      # RAII owner of a file descriptor (move-only)
└── src/
    ├── server.cpp            # TCP echo server
    ├── client.cpp            # stage 1 TCP client
    └── FileDescriptor.cpp
```

## Roadmap

- [x] **0. Tooling**: AddressSanitizer and UndefinedBehaviorSanitizer in Debug builds
- [x] **1. Basic TCP server and client**: `socket`, `bind`, `listen`, `accept`, `connect`, `send`/`recv`, `close`
- [x] **2. Robust I/O**
  - [x] Echo server: `recv` loop that handles data, disconnect (`0`) and errors (`-1`)
  - [x] `SO_REUSEADDR` for immediate restarts
  - [x] `SIGPIPE` handling (`MSG_NOSIGNAL`)
  - [x] `send_all()` that resumes correctly after partial sends
  - [x] Errors on one client's connection end only that connection, logged with their reason
- [x] **3. C++ resource and error handling**
  - [x] `FileDescriptor`: move-only RAII ownership of file descriptors
  - [x] `getaddrinfo()` result owned by `std::unique_ptr` with `freeaddrinfo` as the deleter
  - [x] Setup code moved out of `main()` into `call_getaddrinfo()`, `try_candidate()` and `make_listener()`
  - [x] `std::expected` error handling for setup and for per-client I/O
- [ ] **4. HTTP/1.1 subset**
  - [ ] Reply to every connection with a fixed, valid HTTP response, viewable in a browser
  - [ ] Read a complete request: receive until the blank line that ends the headers, with a size limit
  - [ ] Parse the request line and headers into a `Request` struct, as a pure function with no sockets
  - [ ] Unit tests for the parser (CTest)
  - [ ] Error responses: `400 Bad Request`, `404 Not Found`, `405 Method Not Allowed`
  - [ ] Socket code moved into a library shared by the server and the tests
- [ ] **5. Static file serving**: path-traversal protection and timeouts
- [ ] **6. Baseline benchmark**: single-threaded throughput and latency
- [ ] **7. Concurrency**: a thread pool, benchmarked; optionally an `epoll` event loop, benchmarked against it
- [ ] **8. TLS/HTTPS**: OpenSSL, built on the chosen concurrency model
- [ ] **9. Hardening and final results**: parser fuzzing, CI, final benchmarks compared with nginx, write-up

Stretch goals: IPv6 support, `io_uring`, a reverse proxy, WebSockets.

## References

- [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/html/)
- [Linux man pages](https://man7.org/linux/man-pages/): `socket(2)`, `bind(2)`, `listen(2)`, `accept(2)`, `connect(2)`, `send(2)`, `recv(2)`, `getaddrinfo(3)`, `tcp(7)`
- Michael Kerrisk, *The Linux Programming Interface*, chapters 56–61 (sockets) and 63 (I/O models)
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics) and [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) (HTTP/1.1)

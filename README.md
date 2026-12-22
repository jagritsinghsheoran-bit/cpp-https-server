# cpp-https-server

An HTTPS server I wrote in C++23 on Linux, to understand what happens between typing an address and a page appearing. The sockets, the HTTP parsing, the file serving and the thread pool are mine, on the POSIX socket API. The encryption is OpenSSL.

It serves static files over HTTPS. My site, jagritsheoran.dev, is built to run on it (see [Branches](#branches)).

## This branch

This is `site`: the server as it runs jagritsheoran.dev. `www/` holds my site in place of the demo, and the server adds one small API, a like counter.

| Request | Answer |
|---|---|
| `GET /api/likes` | `{"likes":N}` (`HEAD`: headers only) |
| `POST /api/likes` | Adds one like, returns the new count |
| anything else | `405` with `Allow: GET, HEAD, POST` |

Answers are JSON with `Cache-Control: no-store`. The count lives in `likes.txt` in the `--data` folder (default `data/`, created at startup, not committed). Each like writes `likes.txt.tmp` and renames it over `likes.txt`, so the file never holds half a number. Keep the folder outside `--root`, or it gets served.

This branch is live at https://jagritsheoran.dev, set up as in [docs/deployment.md](docs/deployment.md#deploying-to-a-vm). Its systemd unit adds a data folder outside the repo:

```ini
ExecStart=/home/<user>/cpp-https-server/build-release/server --port 443 --threads 32 --root www --data /home/<user>/site-data --cert <fullchain.pem> --key <privkey.pem>
```

How I run it day to day (deploying, logs, the certificate, backups): [docs/operations.md](docs/operations.md).

The site's frontend (everything in `www/`: design, HTML, CSS, JavaScript, widgets and pixel art) was designed and built with Claude (Anthropic). The server it runs on, the like counter API and the benchmarks are mine.

## Quick start

Needs Linux, a C++23 compiler, CMake 3.20+, OpenSSL 3 with its headers, and [mkcert](https://github.com/FiloSottile/mkcert). Details: [docs/deployment.md](docs/deployment.md).

```sh
cmake -S . -B build && cmake --build build

mkcert -install                     # once
mkdir -p certs && mkcert -cert-file certs/cert.pem -key-file certs/key.pem localhost 127.0.0.1 ::1

./build/server                      # serves ./www on https://localhost:8080
```

Options: `--root <folder>`, `--threads <n>`, `--port <n>`, `--cert <file>`, `--key <file>`.

## Features

- HTTPS only: TLS 1.2 or newer through OpenSSL. Plain HTTP gets no answer.
- Serves files from `www/` (or `--root`), with `index.html` for directories and a `Content-Type` from the extension.
- Serves the root's `404.html` for missing files, if there is one.
- Refuses paths that leave the root (`403`) and hides dotfiles such as `.git` (`404`).
- `GET` and `HEAD`. Other standard methods get `405` with `Allow: GET, HEAD`; unknown ones get `501`.
- Headers up to 8 KiB (`431`), bodies up to 16 KiB with `Content-Length` (`413`).
- A fixed pool of worker threads. `--threads` sets its size; the default is one per hardware thread.
- Keep-alive. A connection gets 5 s for its first request and 2 s between requests. When other clients are waiting, the server answers with `Connection: close` so the worker moves on.
- `TCP_NODELAY` on every connection.
- Sockets and OpenSSL objects owned by RAII types; errors returned as `std::expected`.
- Debug builds run with AddressSanitizer and UndefinedBehaviorSanitizer.

The HTTP rules and status codes are in [docs/http.md](docs/http.md), and how the code fits together is in [docs/architecture.md](docs/architecture.md).

## Performance

Measured with `wrk` on a Release build (Intel Core i5-12450H), 100 connections, a new connection per request, median of three 30-second runs:

| File | 1 thread (stage 6) | 4 workers (stage 7) | Speed-up |
|---|---|---|---|
| 1 KiB | 45,349 req/s | 94,276 req/s | 2.1× |
| 100 KiB | 7,710 req/s, 754 MB/s | 22,626 req/s, 2,212 MB/s | 2.9× |
| 10 MiB | 66 req/s, 660 MB/s | 266 req/s, 2,662 MB/s | 4.0× |

Large files scale with the workers, because the work is copying bytes. Small files stop at about 2×: the main thread accepting connections, and the cost of opening each one, become the limit.

With HTTPS, one keep-alive connection still serves 34,398 1 KiB requests a second, 15% less than plain HTTP. A new TLS handshake for every request costs far more: 11,835 a second against 78,283.

Every run, the method and what I learned from it: [docs/benchmarks.md](docs/benchmarks.md).

## Project structure

```
cpp-https-server/
├── src/            server.cpp, thread_pool.cpp, and the tls, net, http and files libraries
├── include/        their headers
├── docs/           architecture, HTTP, deployment, benchmarks
├── bench/          run.sh (the wrk grid), summarize.py (tables), results/ (raw output)
├── www/            the default document root: a small demo site
├── certs/          your local certificate and key (not committed)
└── CMakeLists.txt
```

## Branches

- `main` is the general static file server. Clone it and use it.
- `site` is my deployment of it, for jagritsheoran.dev. It adds a like counter API (`/api/likes`), and its `www/` holds my site instead of the demo.

Server features go into `main` first and are merged into `site`. Site-only code never goes back to `main`. Each branch keeps its own `www/`, so `www/` on `main` doesn't change any more: a change there would conflict at the next merge.

## Roadmap

- [x] 0. Tooling: sanitizers in Debug builds
- [x] 1. A TCP server and client
- [x] 2. An echo server that survives partial sends and broken clients
- [x] 3. RAII for sockets, errors as `std::expected`
- [x] 4. An HTTP/1.1 subset: reading, parsing and answering requests
- [x] 5. Serving files safely from a document root
- [x] 6. A single-threaded baseline benchmark
- [x] 7. A thread pool and keep-alive
- [x] 8. HTTPS with OpenSSL
- [x] Deployment: live at https://jagritsheoran.dev on an Azure VM, with a Let's Encrypt certificate and a systemd service ([steps](docs/deployment.md#deploying-to-a-vm))

Next: an `epoll` event loop to compare with the thread pool, `sendfile()`, caching headers (`ETag`, `304`), graceful shutdown, IPv6.

## Credits

On this branch, the site's frontend in `www/` and the benchmark scripts in `bench/` were made with Claude (Anthropic), which also helped write these docs. The server code, the like counter and the benchmark method are mine.

## References

- [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/html/)
- [Linux man pages](https://man7.org/linux/man-pages/): `socket(2)`, `accept(2)`, `recv(2)`, `getaddrinfo(3)`, `tcp(7)`
- Michael Kerrisk, *The Linux Programming Interface*, chapters 56–61 and 63
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics) and [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) (HTTP/1.1)

## License

MIT. See [LICENSE](LICENSE).

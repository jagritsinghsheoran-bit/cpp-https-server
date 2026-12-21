# Deployment

## Requirements

- Linux (the code uses the POSIX socket API)
- A C++23 compiler: Clang, or GCC 14 or newer
- CMake 3.20 or newer
- OpenSSL 3 with its development files (`openssl` on Arch, `libssl-dev` on Debian and Ubuntu)
- [mkcert](https://github.com/FiloSottile/mkcert) for a local certificate
- For benchmarks: `wrk`, `taskset` and Python 3 (see [benchmarks.md](benchmarks.md#how-to-run))

## Build

```sh
cmake -S . -B build && cmake --build build
```

The default is a Debug build with AddressSanitizer and UndefinedBehaviorSanitizer: a memory bug stops the server with a report naming the file and line. Sanitized builds are slower and reserve a lot of virtual memory; that is expected.

For speed, build Release in its own folder:

```sh
cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release && cmake --build build-release
```

Configuring also writes `compile_commands.json` for clangd.

## A local certificate

```sh
sudo pacman -S mkcert nss          # or your distro's mkcert package
mkcert -install
mkdir -p certs && mkcert -cert-file certs/cert.pem -key-file certs/key.pem localhost 127.0.0.1 ::1
```

`certs/` is in `.gitignore`.

## Run

Run it from the repository root, because the default paths are relative:

```sh
./build/server
```

| Option | Default | |
|---|---|---|
| `--root <folder>` | `www` | The folder to serve. Checked at startup |
| `--threads <n>` | hardware threads | Worker threads, 1 to 1024 |
| `--port <n>` | `8080` | Not range-checked yet: 99999 wraps to 34463, and 0 picks a free port |
| `--cert <file>` | `certs/cert.pem` | Certificate chain |
| `--key <file>` | `certs/key.pem` | Private key |

At startup it prints `Serving <root> with <n> threads on https://localhost:<port>`. A missing root, a bad certificate or a port in use stops it with the reason.

Open `https://localhost:8080`. A plain `http://` address gets no answer. `curl -v https://localhost:8080` shows the request, the response headers and the TLS version.

Stop it with `Ctrl+C`. `Ctrl+Z` only suspends it, and the port stays taken.

## Threads

Each worker stays with one connection until it ends. When every worker is busy, the server drops keep-alive so waiting clients get a turn, and each of them then pays for a new TLS handshake. So more workers than cores helps: idle workers cost almost nothing, and on a 1–2 CPU machine `--threads 32` is a sensible start. With a worker for each of 100 connections, 1 KiB throughput went from 9,909 to 129,842 requests/s ([benchmarks](benchmarks.md#more-workers-than-connections)).

## Deploying to a VPS

Not live yet. The plan:

1. A small Debian or Ubuntu VPS with a Release build.
2. A domain pointing at it, and a Let's Encrypt certificate from `certbot certonly --standalone -d <domain>`. It uses port 80 briefly; the server doesn't use port 80.
3. Port 443 without root: `sudo setcap 'cap_net_bind_service=+ep' ./build-release/server`, then
   ```sh
   ./build-release/server --port 443 --threads 32 \
     --cert /etc/letsencrypt/live/<domain>/fullchain.pem \
     --key /etc/letsencrypt/live/<domain>/privkey.pem
   ```
4. A systemd service that runs it as a normal user, starts it at boot and restarts it if it stops.
5. Port 443 open in `ufw` and in the provider's firewall.
6. Let's Encrypt certificates last 90 days, and certbot renews them on its own. The server loads the certificate only at startup, so restart it after a renewal.

To update: `git pull`, rebuild, run the `setcap` line again (a new binary loses it), and restart the service.

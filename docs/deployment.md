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

## Deploying to a VM

This is how jagritsheoran.dev runs: an Azure for Students VM with Ubuntu 24.04, size Standard_B2ats_v2 (2 vCPU, 1 GiB RAM). Any Ubuntu VM works the same way.

On Azure for Students, a policy limits the regions you can use. Some, such as Central India, may be blocked: check the allowed list under Policy before creating the VM. Mine is in India South Central.

1. Give the VM a static public IP, and open ports 22, 80 and 443 in its firewall (on Azure, the network security group). The server uses 443; certbot needs 80 to get and renew the certificate.

2. Point the domain at it. At my registrar (Hostinger): an `A` record for `@` to the VM's IP, and a `CNAME` for `www` to the domain.

3. Add swap, so the build fits in 1 GiB of RAM:
   ```sh
   sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
   sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

4. Build with GCC 14. Ubuntu's default `g++` is 13, which lacks `std::ranges::to`. One job at a time keeps memory low:
   ```sh
   sudo apt install git cmake g++-14 libssl-dev certbot acl
   git clone https://github.com/jagritsinghsheoran-bit/cpp-https-server.git && cd cpp-https-server
   cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_COMPILER=g++-14
   cmake --build build-release -j1
   ```

5. Get the certificate, then let the server's user read it, including future renewals:
   ```sh
   sudo certbot certonly --standalone -d <domain> -d www.<domain>
   sudo setfacl -R -m u:<user>:rX /etc/letsencrypt/live /etc/letsencrypt/archive
   sudo setfacl -R -d -m u:<user>:rX /etc/letsencrypt/archive
   ```
   certbot prints where it saved `fullchain.pem` and `privkey.pem`; the service below needs both.

6. Run it as a service. `/etc/systemd/system/site.service`:
   ```ini
   [Unit]
   Description=cpp-https-server

   [Service]
   User=<user>
   WorkingDirectory=/home/<user>/cpp-https-server
   ExecStart=/home/<user>/cpp-https-server/build-release/server --port 443 --threads 32 --root www --cert <fullchain.pem> --key <privkey.pem>
   AmbientCapabilities=CAP_NET_BIND_SERVICE
   Restart=always

   [Install]
   WantedBy=multi-user.target
   ```
   ```sh
   sudo systemctl daemon-reload && sudo systemctl enable --now site
   ```
   `AmbientCapabilities` lets a normal user bind port 443, so there is no `setcap` to redo after a rebuild. `Restart=always` brings it back if it stops, and `enable` starts it at boot. It uses about 2.6 MB of RAM.

7. Restart it after each renewal, because the server loads the certificate only at startup. `/etc/letsencrypt/renewal-hooks/deploy/restart-site.sh`:
   ```sh
   #!/bin/sh
   systemctl restart site
   ```
   ```sh
   sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/restart-site.sh
   sudo certbot renew --dry-run
   ```

To update:

```sh
git pull && cmake --build build-release -j1 && sudo systemctl restart site
```

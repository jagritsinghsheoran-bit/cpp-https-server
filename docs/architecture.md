# Architecture

Four small libraries, a thread pool and the server program:

```
server.cpp   main(), handle_client()                  what the server does
├── ThreadPool  worker threads, connection queue      who does the work
├── tls      certificate, handshake, encryption       how bytes are protected
├── net      listening socket, reading requests       how bytes move
├── http     parsing requests, building responses     what the bytes mean
└── files    finding and reading files                where the content comes from
```

`main()` accepts connections and submits each one to the pool. A worker runs `handle_client()`: it does the TLS handshake, then loops over the requests on that connection. For each one it reads the bytes (`net`), parses them (`http`), finds the file (`files`) and sends the response.

## Thread pool

`thread_pool.h`, `thread_pool.cpp`

| Member | Job |
|---|---|
| `ThreadPool(count, handler)` | Starts `count` workers; each runs `handler` for every connection it takes |
| `submit(fd)` | Moves a connection into the queue and wakes one worker |
| `has_waiting()` | Whether a connection is waiting; the server then drops keep-alive |
| `~ThreadPool()` | Stops the workers once the queue is empty, and joins them |

The queue holds `FileDescriptor`s, which are move-only, so exactly one worker owns each connection and it closes itself when that worker is done. One mutex guards the queue. It is held only to push or pop, never while a request is handled. Idle workers sleep on a condition variable. The pool knows nothing about HTTP.

## tls

`tls.h`, `tls.cpp`: all the OpenSSL code.

| Function | Job |
|---|---|
| `make_tls_context(cert, key)` | Creates the `SSL_CTX` once at startup: TLS 1.2 minimum, certificate and key loaded and checked against each other |
| `TlsConnection::accept(ctx, fd)` | The handshake for one connection |
| `TlsConnection::read(buf, len)` | One `SSL_read()` |
| `TlsConnection::write_all(buf, len)` | Writes everything, across partial writes |
| `TlsConnection::shutdown()` | Sends `close_notify` before the socket closes |

## net

`net.h`, `net.cpp`, `FileDescriptor.h`

| Function | Job |
|---|---|
| `make_listener()` | Tries each address from `getaddrinfo()`: socket, `SO_REUSEADDR`, bind, listen with a `SOMAXCONN` backlog |
| `read_request(conn)` | Reads until the blank line that ends the headers, up to 8 KiB |
| `read_body(conn, body, length)` | Reads the rest of a body of `length` bytes |
| `set_receive_timeout()`, `set_tcp_nodelay()` | Socket options for each connection |

## http

`http.h`, `http.cpp`: parsing and responses, with no socket code.

| Function | Job |
|---|---|
| `parse_request(raw)` | Splits the request line from the headers, checks both and the `Host` rule |
| `decode_target(target)` | Drops the query string and percent-decodes the path |
| `body_length(request)` | Checks `Content-Length` and `Transfer-Encoding`; returns the length or the status to answer with |
| `wants_keep_alive(request)` | Reads the version and the `Connection` header |
| `build_response(response, include_body, keep_alive)` | Status line, headers, `Content-Length`, `Connection`, body |
| `error_response(code, reason)` | A small HTML error page with `Cache-Control: no-store` |

Parsing works on `std::string_view`, so nothing is copied until it is known to be valid.

## files

`file_service.h`, `file_service.cpp`

| Function | Job |
|---|---|
| `resolve_path(root, path)` | Maps a request path to a file inside the root, or refuses ([rules](http.md#serving-files)) |
| `read_file(path)` | Reads the whole file in binary mode |
| `get_content_type(path)` | The `Content-Type` for the extension |

## Errors

Anything that can fail returns `std::expected` with a typed error: `errno` for socket calls, `TlsIoError` and `ReadError` for reads, `RequestParseError` for parsing, `FileError` for files. The caller decides what an error means:

- Setup errors (no document root, bad certificate, port in use) print the reason and exit.
- A failed handshake closes the connection.
- A client that closes or goes quiet is dropped without an answer.
- Parse, body and file errors get their status code.

`SIGPIPE` is ignored, so a client that disconnects mid-response can't stop the server.

## Limitations

- Each worker stays with one connection until it ends, so a slow client holds a worker. More `--threads` raise the limit; an `epoll` event loop would remove it.
- The main thread accepts every connection. For small files that is now the bottleneck.
- The connection queue has no size limit.
- Files are read whole into memory before sending. `sendfile()` would avoid that.
- IPv4 only: the first address that works (`0.0.0.0`) is used.
- The certificate is loaded once, so a renewed certificate needs a restart.

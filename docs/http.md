# HTTP

A deliberate subset of HTTP/1.1 ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)), enough for a static file server.

| | Supported |
|---|---|
| Transport | HTTPS only, TLS 1.2 or newer. Plain HTTP gets no answer |
| Methods | `GET` and `HEAD`. The other standard methods get `405` with `Allow: GET, HEAD`; unknown methods get `501` |
| Versions | `HTTP/1.1` and `HTTP/1.0`. `HTTP/1.2` to `1.9` count as `1.1`; `HTTP/2.0` and `3.0` get `505` |
| Target | Must start with `/`. Percent-decoded once; the query string is ignored |
| `Host` | Exactly one in HTTP/1.1, optional in HTTP/1.0 |
| Headers | Up to 8 KiB in total. Names are case-insensitive |
| Bodies | Read when there is a `Content-Length`, up to 16 KiB. `Transfer-Encoding` (chunked) gets `501` |
| Connections | Keep-alive, see [below](#connections). No pipelining |

## Request validation

`parse_request()` checks, in order:

1. The request line is exactly `METHOD target VERSION`, with single spaces.
2. The method is one of the ten standard ones, matched case-sensitively: `get` is not `GET`.
3. The target starts with `/`.
4. The version is one the server knows.
5. Each header line has a colon, no whitespace before it, and no stray `\r` or `\n`. Values are trimmed; names are stored in lowercase.
6. An HTTP/1.1 request has exactly one `Host`.

`decode_target()` drops everything after `?`, rejects a `#`, and decodes each `%XX` once. A `%` without two hex digits after it, or one that decodes to a null byte, is a `400`.

## Serving files

`resolve_path(root, path)` maps the decoded path to a file inside the root:

1. The path is split at `/`. A `..` segment gets `403`. A segment starting with `.` gets `404`, so `.git` doesn't seem to exist.
2. The leading `/` is dropped before joining with the root, so `/etc/passwd` can't replace it.
3. The joined path, with symlinks resolved, must still be inside the root. A symlink that leads out gets `403`.
4. A missing path gets `404`. A directory is served as its `index.html`, checked again.
5. Anything that isn't a regular file, such as a directory without `index.html`, gets `403`.

Filesystem errors (no permission, a name that is too long) become `404`, never an exception.

A missing file gets the root's `404.html` with status `404`, if there is one; otherwise a small built-in page.

`Content-Type` comes from the extension, case-insensitively:

| Extension | `Content-Type` |
|---|---|
| `.html`, `.htm` | `text/html; charset=utf-8` |
| `.css` | `text/css; charset=utf-8` |
| `.js` | `text/javascript; charset=utf-8` |
| `.json` | `application/json` |
| `.txt` | `text/plain; charset=utf-8` |
| `.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.ico` | the matching `image/` type |
| `.pdf` | `application/pdf` |
| `.xml` | `application/xml` |
| `.woff2` | `font/woff2` |
| anything else | `application/octet-stream` |

## Status codes

| Status | When |
|---|---|
| `200 OK` | A file was found |
| `400 Bad Request` | A malformed request line, target, version or header; bad percent-encoding; a missing or duplicate `Host`; more than one `Content-Length`, or one that isn't a number |
| `403 Forbidden` | A `..` segment, a symlink out of the root, or something that isn't a file |
| `404 Not Found` | No such file, or a name starting with `.` |
| `405 Method Not Allowed` | A standard method other than `GET` or `HEAD` |
| `413 Content Too Large` | A body over 16 KiB |
| `431 Request Header Fields Too Large` | Headers over 8 KiB |
| `500 Internal Server Error` | The file exists but couldn't be read |
| `501 Not Implemented` | An unknown method, or `Transfer-Encoding` |
| `505 HTTP Version Not Supported` | `HTTP/2.0` or `HTTP/3.0` |

`HEAD` gets the same status and headers as `GET`, with no body. Error pages carry `Cache-Control: no-store`.

## Connections

HTTP/1.1 connections stay open unless the client sends `Connection: close`. HTTP/1.0 connections stay open only with `Connection: keep-alive`.

The server closes the connection:

- after the client asks it to;
- after any `400`, `405`, `413`, `431`, `501` or `505`;
- when the client sends a second request before the first is answered (pipelining);
- when other clients are waiting for a worker (the response says `Connection: close`);
- after 5 s without a first request, or 2 s without the next one.

## Limitations

- No `http://` port and no redirect to `https://`.
- `/docs` without a trailing slash is served directly instead of redirecting to `/docs/`, so relative links in that `index.html` point at the wrong folder.
- No caching headers (`ETag`, `Last-Modified`) and no compression.
- Header names aren't checked against every character RFC 9110 forbids.
- A request rejected for its size is closed before it is fully read, so the client may see a reset instead of the `413` or `431`.

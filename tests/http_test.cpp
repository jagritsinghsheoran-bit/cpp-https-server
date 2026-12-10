// tests/http_test.cpp — unit tests for the http library (run with: ctest --test-dir build --output-on-failure)


#include "http.h"

#include <iostream>
#include <string_view>

static int failures = 0;

#define CHECK(cond)                                                        \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::cerr << __FILE__ << ":" << __LINE__                       \
                      << ": CHECK failed: " #cond "\n";                    \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

// true if parsing a whole request fails with exactly error `e`
static bool request_fails_with(std::string_view raw, RequestParseError e)
{
    auto r = parse_request(raw);
    return !r && r.error() == e;
}

// true if parsing a single header line fails with BadHeader
static bool header_is_bad(std::string_view line)
{
    auto h = parse_request_header(line);
    return !h && h.error() == RequestParseError::BadHeader;
}

// ---------------------------------------------------------------------------
// Request line
// ---------------------------------------------------------------------------

static void test_request_line_valid()
{
    auto r = parse_request("GET /index.html HTTP/1.1\r\nHost: x\r\n\r\n");
    CHECK(r);
    if (!r) return;
    CHECK(r->method == RequestMethod::Get);
    CHECK(r->request_target == "/index.html");
    CHECK(r->http_ver == HttpVersion::Http11);

    auto head = parse_request("HEAD / HTTP/1.1\r\nHost: x\r\n\r\n");
    CHECK(head);
    if (head) CHECK(head->method == RequestMethod::Head);

    auto v10 = parse_request("GET / HTTP/1.0\r\n\r\n");
    CHECK(v10);
    if (v10) CHECK(v10->http_ver == HttpVersion::Http10);

    // higher HTTP/1.x minor versions are treated as HTTP/1.1
    auto v15 = parse_request("GET / HTTP/1.5\r\nHost: x\r\n\r\n");
    CHECK(v15);
    if (v15) CHECK(v15->http_ver == HttpVersion::Http11);
}

static void test_request_line_invalid()
{
    // methods are case-sensitive; unknown names → 501
    CHECK(request_fails_with("get / HTTP/1.1\r\nHost: x\r\n\r\n", RequestParseError::UnknownMethod));
    CHECK(request_fails_with("FOO / HTTP/1.1\r\nHost: x\r\n\r\n", RequestParseError::UnknownMethod));

    // structure: exactly two single spaces
    CHECK(request_fails_with("GET  / HTTP/1.1\r\nHost: x\r\n\r\n",        RequestParseError::BadRequestLine));
    CHECK(request_fails_with("GET /\r\nHost: x\r\n\r\n",                  RequestParseError::BadRequestLine));
    CHECK(request_fails_with("GET / HTTP/1.1 junk\r\nHost: x\r\n\r\n",    RequestParseError::BadRequestLine));
    CHECK(request_fails_with("GET / HTTP/1.1",                            RequestParseError::BadRequestLine)); // no \r\n at all

    // target must start with '/'
    CHECK(request_fails_with("GET x HTTP/1.1\r\nHost: x\r\n\r\n", RequestParseError::BadTarget));

    // version
    CHECK(request_fails_with("GET / http/1.1\r\nHost: x\r\n\r\n", RequestParseError::BadVersion));
    CHECK(request_fails_with("GET / \r\nHost: x\r\n\r\n",         RequestParseError::BadVersion));
    CHECK(request_fails_with("GET / HTTP/2.0\r\nHost: x\r\n\r\n", RequestParseError::UnsupportedVersion));
}

// ---------------------------------------------------------------------------
// Single header line
// ---------------------------------------------------------------------------
static void test_header_line_valid()
{
    auto h = parse_request_header("Host: x");
    CHECK(h);
    if (h) { CHECK(h->name == "host"); CHECK(h->value == "x"); }

    // value trimmed at both ends, colons inside the value kept
    auto port = parse_request_header("Host:   localhost:8080  ");
    CHECK(port);
    if (port) { CHECK(port->name == "host"); CHECK(port->value == "localhost:8080"); }

    // name lowercased, no space after the colon is fine
    auto upper = parse_request_header("HOST:x");
    CHECK(upper);
    if (upper) { CHECK(upper->name == "host"); CHECK(upper->value == "x"); }

    // inner spaces in the value are kept
    auto ua = parse_request_header("User-Agent: a b c");
    CHECK(ua);
    if (ua) { CHECK(ua->name == "user-agent"); CHECK(ua->value == "a b c"); }

    // empty values are allowed
    auto empty = parse_request_header("X-Empty:");
    CHECK(empty);
    if (empty) CHECK(empty->value.empty());

    auto spaces = parse_request_header("X-Spaces:    ");
    CHECK(spaces);
    if (spaces) CHECK(spaces->value.empty());
}

static void test_header_line_invalid()
{
    CHECK(header_is_bad("Host : x"));     // whitespace before the colon (RFC 9112 §5.1)
    CHECK(header_is_bad("Host x"));       // no colon
    CHECK(header_is_bad(": x"));          // empty name
    CHECK(header_is_bad(" Host: x"));     // leading space (obsolete line folding)
    CHECK(header_is_bad("\tHost: x"));    // leading tab
    CHECK(header_is_bad("My Header: x")); // space inside the name
    CHECK(header_is_bad("Ho\nst: x"));    // stray line feed
}

// ---------------------------------------------------------------------------
// Whole header section and Host rules
// ---------------------------------------------------------------------------
static void test_headers_in_request()
{
    auto r = parse_request("GET / HTTP/1.1\r\nHost: example.com\r\nAccept: */*\r\n\r\n");
    CHECK(r);
    if (!r) return;
    CHECK(r->headers.size() == 2);
    if (r->headers.size() == 2) {
        CHECK(r->headers[0].name == "host");
        CHECK(r->headers[0].value == "example.com");
        CHECK(r->headers[1].name == "accept");
        CHECK(r->headers[1].value == "*/*");
    }

    // a bad header line anywhere fails the whole request
    CHECK(request_fails_with("GET / HTTP/1.1\r\nHost: x\r\nBad Header: y\r\n\r\n", RequestParseError::BadHeader));

    // headers that never end (no empty line)
    CHECK(request_fails_with("GET / HTTP/1.1\r\nHost: x\r\n", RequestParseError::BadHeader));
}

static void test_host_rules()
{
    // HTTP/1.1 needs exactly one Host
    CHECK(request_fails_with("GET / HTTP/1.1\r\n\r\n",                       RequestParseError::MissingHost));
    CHECK(request_fails_with("GET / HTTP/1.1\r\nAccept: */*\r\n\r\n",        RequestParseError::MissingHost));
    CHECK(request_fails_with("GET / HTTP/1.1\r\nHost: a\r\nHost: b\r\n\r\n", RequestParseError::DuplicateHost));

    // header names are case-insensitive
    CHECK(parse_request("GET / HTTP/1.1\r\nhOsT: x\r\n\r\n"));

    // HTTP/1.0 doesn't require Host; zero headers is valid
    auto v10 = parse_request("GET / HTTP/1.0\r\n\r\n");
    CHECK(v10);
    if (v10) CHECK(v10->headers.empty());
}

// ---------------------------------------------------------------------------
int main()
{
    test_request_line_valid();
    test_request_line_invalid();
    test_header_line_valid();
    test_header_line_invalid();
    test_headers_in_request();
    test_host_rules();

    if (failures > 0) {
        std::cerr << failures << " check(s) failed\n";
        return 1;
    }
    std::cout << "all tests passed\n";
    return 0;
}
#pragma once
#include <optional>
#include <string_view>
#include <expected>
#include <string>
#include <vector>

inline constexpr std::size_t max_body_size=16*1024;   // 16 KiB

enum class RequestMethod
{
    Get,
    Head,
    Query,
    Options,
    Trace,
    Put,
    Delete,
    Post,
    Patch,
    Connect
};
enum class HttpVersion
{
    Http10,
    Http11,
    Http12,
    Http13,
    Http14,
    Http15,
    Http16,
    Http17,
    Http18,
    Http19,

    Http20,
    Http30,
};



enum class RequestParseError
{
    //request-line errors
    BadRequestLine,//bad syntax or \r\n bad no of spaces    400
    BadTarget,//target part of the request line doesnt start with / as well as percent decoding     400
    BadVersion,//unrecognized http version,bad syntax   400
    UnknownMethod,//anthing outside of the RequestMethod enum   501 
    UnsupportedVersion,//unsuported http version     505

    //header errors
    MissingHost,//no host in HTTP/1.1 request headers   400
    DuplicateHost,//more than one host in HTTP/1.1 request headers  400
    BadHeader,//syntax error in the HTTP/1.1 requesr header 400
};


struct Header
{
    std::string name;
    std::string value;
    
};
struct Request
{
    RequestMethod method;
    std::string request_target;
    HttpVersion http_ver;
    std::vector<Header>headers;
    std::string path;
    std::string body;
};

struct Response
{
    int status_code=200;
    std::string reason="OK";
    std::vector<Header>headers;
    std::string body="Hello From Server";
};
struct Status
{
    int code;
    std::string_view reason;
};



std::optional<RequestMethod> string_to_method(std::string_view str_method);
std::string_view method_to_string(RequestMethod method);

std::expected<Request,RequestParseError> parse_request_line(std::string_view req_line);//called to parse the request line part of the request

std::expected<std::vector<Header>,RequestParseError> parse_request_headers(std::string_view block);//parse the whole header block will return a vector with all of the headers
std::expected<Header,RequestParseError> parse_request_header(std::string_view line);//parse a single header

std::expected<std::string,RequestParseError> decode_target(std::string_view raw_target);//check the request targets / percent deecoding 
std::expected<Request,RequestParseError> parse_request(std::string_view raw);//called once parses whole request

Status status_for(RequestParseError e);

std::string build_response(const Response& response,bool include_body=true,bool keep_alive=false);


Response error_response(int code, std::string_view reason);   // or take a Status
//returns a Response object to every possible error 

bool wants_keep_alive(const Request& req);


std::expected<std::size_t,Status>body_length(const Request& req);

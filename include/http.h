#pragma once
#include <optional>
#include <string_view>
#include <expected>
#include <string>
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
    BadTarget,//target part of the request line doesnt start with 400
    BadVersion,//unrecognized http version,bad syntax   400
    UnknownMethod,//anthing outside of the RequestMethod enum   501 
    UnsupportedVersion//unsuported http version     505
};



struct Request
{
    RequestMethod method;
    std::string request_target;
    HttpVersion http_ver;
};
struct Status
{
    int code;
    std::string_view reason;
};


std::optional<RequestMethod> string_to_method(std::string_view str_method);
std::string_view method_to_string(RequestMethod method);

std::expected<Request,RequestParseError> parse_request_line(std::string_view req_line);//called to parse the request line part of the request
std::expected<Request,RequestParseError> parse_request(std::string_view raw);//called once parses whole request

Status status_for(RequestParseError e);






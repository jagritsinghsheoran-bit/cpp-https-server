#include "http.h"
std::optional<RequestMethod> string_to_method(std::string_view str_method)
{
    if(str_method=="GET")
    {
        return  RequestMethod::Get;
    }
    else if(str_method=="HEAD")
    {
        return RequestMethod::Head;
    }
    else if(str_method=="QUERY")
    {
        return RequestMethod::Query;
    }
    else if(str_method=="OPTIONS")
    {
        return RequestMethod::Options;
    }
    else if(str_method=="TRACE")
    {
        return RequestMethod::Trace;
    }
    else if(str_method=="PUT")
    {
        return RequestMethod::Put;
    }
    else if(str_method=="DELETE")
    {
        return RequestMethod::Delete;
    }
    else if(str_method=="POST")
    {
        return RequestMethod::Post;
    }
    else if(str_method=="PATCH")
    {
        return RequestMethod::Patch;
    }
    else if(str_method=="CONNECT")
    {
        return RequestMethod::Connect;
    }
    else
    {
        return std::nullopt;
    }
}
std::optional<HttpVersion> string_to_version(std::string_view str_ver)
{
    if(str_ver=="HTTP/1.0")
    {
        return HttpVersion::Http10;
    }
    else if(str_ver=="HTTP/1.1")
    {
        return HttpVersion::Http11;
    }
    else if(str_ver=="HTTP/1.2"||str_ver=="HTTP/1.3"||str_ver=="HTTP/1.4"||str_ver=="HTTP/1.5"||str_ver=="HTTP/1.6"||str_ver=="HTTP/1.7"||str_ver=="HTTP/1.8"||str_ver=="HTTP/1.9")
    {
        return HttpVersion::Http11;
    }
    else if(str_ver=="HTTP/2.0")
    {
        return HttpVersion::Http20;
    }
    else if(str_ver=="HTTP/3.0")
    {
        return HttpVersion::Http30;
    }
    else
    {
        return std::nullopt;
    }
}
std::string_view method_to_string(RequestMethod method)
{
    switch(method)
    {
        case RequestMethod::Get:
        {
            return "GET";
        }
        case RequestMethod::Head:
        {
            return "HEAD";
        }
        case RequestMethod::Query:
        {
            return "QUERY";
        }
        case RequestMethod::Options:
        {
            return "OPTIONS";
        }
        case RequestMethod::Trace:
        {
            return "TRACE";
        }
        case RequestMethod::Put:
        {
            return "PUT";
        }
        case RequestMethod::Delete:
        {
            return "DELETE";
        }
        case RequestMethod::Post:
        {
            return "POST";
        }
        case RequestMethod::Patch:
        {
            return "PATCH";
        }
        case RequestMethod::Connect:
        {
            return "CONNECT";
        }
        default:
        {
            return{};
        }
    }
}
std::string version_to_string(HttpVersion version)
{
    switch(version)
    {
        case HttpVersion::Http10:
        {
            return "HTTP/1.0";
        }
        case HttpVersion::Http11:
        {
            return "HTTP/1.1";
        }
        case HttpVersion::Http20:
        {
            return "HTTP/2.0";
        }
        case HttpVersion::Http30:
        {
            return "HTTP/3.0";
        }
        default:
        {
            return "HTTP/1.1";
        }
    }
}

std::expected<Request,RequestParseError> parse_request_line(std::string_view req_line)
{
    Request request;
    //count no of spaces should be equal to 2
    std::size_t space_count=0;
    for(const auto& c:req_line)
    {
        if(c==' ')
        {
            space_count++;
        }
    }
    if(space_count!=2)
    {
        return std::unexpected(RequestParseError::BadRequestLine);
    }
    std::string_view str_method;
    std::string_view str_target;
    std::string_view str_version;

    std::size_t second_space_pos;
    std::size_t first_space_pos;
    std::size_t last_pos;
    
    first_space_pos=req_line.find(' ');
    if(first_space_pos!=std::string::npos)
    {
        second_space_pos=req_line.find(' ',first_space_pos+1);
    }
    else
    {
        return std::unexpected(RequestParseError::BadRequestLine);
    }
    if(second_space_pos!=std::string::npos)
    {
        last_pos=req_line.find("\r\n",second_space_pos+1);
    }
    else
    {
        return std::unexpected(RequestParseError::BadRequestLine);
    }
    str_method=req_line.substr(0,first_space_pos);
    str_target=req_line.substr(first_space_pos+1,second_space_pos-(first_space_pos+1));
    str_version=req_line.substr(second_space_pos+1,last_pos-(second_space_pos+1));

    //check the method

    std::optional<RequestMethod> method=string_to_method(str_method);
    if(method)
    {
        request.method=*method;
    }
    else
    {
        return std::unexpected(RequestParseError::UnknownMethod);
    }

    //check the target
    
    if(str_target.empty())
    {
        return std::unexpected(RequestParseError::BadRequestLine);
    }
    else if(str_target[0]!='/')
    {
        return std::unexpected(RequestParseError::BadTarget);
    }
    else
    {
        request.request_target=str_target;   
    }

    //check the http version
    std::optional<HttpVersion> version=string_to_version(str_version);
    if(version)
    {
        if(*version==HttpVersion::Http20||*version==HttpVersion::Http30)
        {
            return std::unexpected(RequestParseError::UnsupportedVersion);
        }
        request.http_ver=*version;
    }
    else
    {
        return std::unexpected(RequestParseError::BadVersion);
    }

    return request;
}

std::expected<Request,RequestParseError> parse_request(std::string_view raw)
{
    std::size_t line_end = raw.find("\r\n");
    if (line_end == std::string_view::npos)
    {
        return std::unexpected(RequestParseError::BadRequestLine);
    }
        

    auto line = parse_request_line(raw.substr(0, line_end));
    if (!line)
    {
        return std::unexpected(line.error());
    }

    return line;         
}

Status status_for(RequestParseError e)
{
    switch(e)
    {
        case RequestParseError::BadRequestLine:
        {
            return{400,"Bad Request"};
        }
        case RequestParseError::BadTarget:
        {
            return{400,"Bad Request"};
        }
        case RequestParseError::BadVersion:
        {
            return{400,"Bad Request"};
        }
        case RequestParseError::UnknownMethod:
        {
            return{501,"Not Implemented"};
        }
        case RequestParseError::UnsupportedVersion:
        {
            return{505,"HTTP Version Not Supported"};
        }

    }
    return {500,"Internal Server Error"};

}

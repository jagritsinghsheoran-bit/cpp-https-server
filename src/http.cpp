#include "http.h"
#include <unordered_map>
#include <charconv>//for std::from_chars in body_length()
namespace
{
   
     const std::unordered_map<char, int> hexMap = 
    {
    {'0', 0}, {'1', 1}, {'2', 2}, {'3', 3},
    {'4', 4}, {'5', 5}, {'6', 6}, {'7', 7},
    {'8', 8}, {'9', 9},

    {'a', 10}, {'b', 11}, {'c', 12},
    {'d', 13}, {'e', 14}, {'f', 15},

    {'A', 10}, {'B', 11}, {'C', 12},
    {'D', 13}, {'E', 14}, {'F', 15}    };

}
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


//parse request line 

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

//parse the headers 
std::expected<Header,RequestParseError> parse_request_header(std::string_view line)
{
    //parse the header line 
    //rules: 
    //must contain a name followed by a : (must contain (:) )
    //remember to store the name in lowecase and return a Header object{name,value}
    //line cant start with a space or a tab 
    //no space btw the name and the : 
    //empty values are allowed 

    /*
    The official syntax for an HTTP header line is:
    field-name ":" OWS field-value OWS
    OWS=optional whitespace
    */
    std::string name;
    std::string value;

    constexpr char colon =':';

    if (line.find_first_of("\r\n") != std::string_view::npos)
    {
        return std::unexpected(RequestParseError::BadHeader);
    }
        
    std::size_t colon_pos = line.find(colon);

    if (colon_pos == std::string_view::npos)
        return std::unexpected(RequestParseError::BadHeader);

    if(line.starts_with(' ')||line.starts_with('\t'))
    {
        return std::unexpected(RequestParseError::BadHeader);
    }

    std::size_t header_start=0;
    std::size_t colon_start=line.find(colon);

    name=line.substr(header_start,colon_start-header_start);
    if(name.empty())
    {
        return std::unexpected(RequestParseError::BadHeader);
    }
    if(name.find_first_of(" \t") != std::string::npos)
    {
        return std::unexpected(RequestParseError::BadHeader);
    }
    for(auto& c : name)
    {
        c=static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    }

    std::size_t value_start=line.find_first_not_of(" \t",colon_pos+1);
    std::size_t value_end=line.find_last_not_of(" \t");

    if(value_start!=std::string::npos&&value_start<=value_end)
    {
        value=line.substr(value_start,value_end-value_start+1);
    }

    return Header{std::move(name),std::move(value)};
}
std::expected<std::vector<Header>,RequestParseError> parse_request_headers(std::string_view block)
{
    std::vector<Header>headers{};

    std::string_view delimitor="\r\n";
    std::size_t start=0;
    std::size_t end =block.find(delimitor);
    while(end!=std::string_view::npos)
    {
        std::string_view line=block.substr(start,end-start);
        auto header_line=parse_request_header(line);
        if(!header_line)
        {
            return std::unexpected(header_line.error());
        }
        headers.push_back(std::move(*header_line));
        start=end+delimitor.length();
        end = block.find(delimitor, start);
    }

    return headers;
    
}
std::expected<std::string,RequestParseError> decode_target(std::string_view raw_target)
{
    std::string path;//final path,returned on sucess

    //rules : 
    //1. must not contain #
    //2. cut string after '?' keep everything before it 
    //3. % must be followed by two hexadecimal digits 
    //4. valid %XX is replaced by a single byte with that value 
    //5. upper and lower-case hex digits mean the same 
    //6. decoded null byte %00 is an error 
    //7. + is not treated as a space 
    
    if(raw_target.find('#')!=std::string_view::npos)//contains #
    {
        return std::unexpected(RequestParseError::BadTarget);
    }

    std::string_view new_target;
    std::size_t new_end=raw_target.find('?');
    
    new_target=raw_target.substr(0,new_end);


    std::string final_path;
    //loop through the new string and append to final_path
    for(std::size_t i=0;i<new_target.size();++i)
    {
        if(new_target[i]=='%')
        {
            if(i+2>=new_target.size())
            {
                return std::unexpected(RequestParseError::BadTarget);
            }
            if(hexMap.find(new_target[i+1])!=hexMap.end()&&hexMap.find(new_target[i+2])!=hexMap.end())
            {
                int value=hexMap.at(new_target[i+1])*16+hexMap.at(new_target[i+2]);
                if(value==0)
                {
                    return std::unexpected(RequestParseError::BadTarget);
                }
                char c =static_cast<char>(value);
                final_path+=c;
                i+=2;
            }
            else
            {
                return std::unexpected(RequestParseError::BadTarget);
            }
        }
        else
        {
            final_path+=new_target[i];
        }
        
    }

    return final_path;
    
}
std::expected<Request,RequestParseError> parse_request(std::string_view raw)
{
    //parsing the request line
    std::size_t line_end = raw.find("\r\n");
    if (line_end == std::string_view::npos)
    {
        return std::unexpected(RequestParseError::BadRequestLine);
    }
    
    auto request = parse_request_line(raw.substr(0, line_end));
    if (!request)
    {
        return std::unexpected(request.error());
    }
    
    //getting the path from the request_target

    auto req_targ=decode_target(request->request_target);
    if(!req_targ)
    {
        return std::unexpected(req_targ.error());
    }
    request->path=std::move(*req_targ);


    //parsing the request headers 
    std::size_t start=line_end+2;
    std::size_t header_end=raw.find("\r\n\r\n");

    if(header_end==std::string_view::npos)
    {
        return std::unexpected(RequestParseError::BadHeader);
    }    

    std::string_view header_block=raw.substr(start,header_end+2-start);
    auto check_headers=parse_request_headers(header_block);
    if(!check_headers)
    {
        return std::unexpected(check_headers.error());
    }
    //add the request header to the full request
    request->headers=std::move(*check_headers);

    //server must respond with 400 bad request if : 
    //1. there is no host header 
    //2. there is more than one Host header

    if(request->http_ver==string_to_version("HTTP/1.1"))
    {
        std::size_t host_count=0;
        for(const auto& val :request->headers)
        {
            if(val.name=="host")
            {
                host_count++;
            }
        }
        if(host_count==0)
        {
            return std::unexpected(RequestParseError::MissingHost);
        }
        else if(host_count>1)
        {
            return std::unexpected(RequestParseError::DuplicateHost);
        }
    }

    //request passed all syntax checks now check the path

    
    return request;
}

Status status_for(RequestParseError e)
{
    switch(e)
    {
        //request errors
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
        case RequestParseError::BadHeader:
        {
            return {400,"Bad Request"};
        }
        case RequestParseError::MissingHost:
        {
            return {400,"Bad Request"};
        }
        case RequestParseError::DuplicateHost:
        {
            return {400,"Bad Request"};
        }
        //server errors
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

std::string build_response(const Response& r,bool include_body,bool keep_alive)
{
    std::string response="HTTP/1.1 "+std::to_string(r.status_code)+" ";
    response+=r.reason;
    response+="\r\n";
    for(const auto& val:r.headers)
    {
        response+=val.name;
        response+=": ";
        response+=val.value;
        response+="\r\n";
    }
    //default headers
    response += "Content-Length: " + std::to_string(r.body.size()) + "\r\n";
    if(keep_alive)
    {
        response+="Connection: keep-alive\r\n";
    }
    else
    {
        response += "Connection: close\r\n";
    }
    response += "\r\n";
    if(include_body)
    {
        response+=r.body;
    }
    return response;
}

Response error_response(int code, std::string_view reason)
{
    Response r;
    r.status_code = code;
    r.reason = std::string(reason);
    r.headers = {
        {"Content-Type", "text/html; charset=utf-8"},
        {"Cache-Control", "no-store"},
    };
    r.body = "<h1>" + std::to_string(code) + " " + std::string(reason) + "</h1>";
    return r;
    
}


bool wants_keep_alive(const Request& req)
{
    std::string type;
    for(const auto& val:req.headers)
    {
        if(val.name=="connection")
        {
            type=val.value;
        }
    }
    for(auto& c:type)
    {
        c=static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    }
    if(req.http_ver==HttpVersion::Http11&&type=="close")
    {
        return false;
    }
    if(req.http_ver==HttpVersion::Http10&&type!="keep-alive")
    {
        return false;
    }
    return true;
}




//Functions for adding POST capabilites

std::expected<std::size_t,Status>body_length(const Request& req)
{
    //rules 
    //1. no transfer encoding
    //2. only one content-length header     400
    //3. no content lenght headet return 0
    //4. vlaue isnt only digits     400
    //5. value over max body size       413
    //6.return value

    std::size_t content_length_header_count=0;
    std::string_view value;
    //loop through the headers if transfer-encoding present 501 close this doesnt support chunky bodies 
    for(const auto& header:req.headers)
    {
        if(header.name=="transfer-encoding")
        {
            return std::unexpected(Status{501,"Not Implemented"});
        }
        if(header.name=="content-length")
        {
            content_length_header_count++;
            if(content_length_header_count>1)
            {
            
                return std::unexpected(Status{400,"Bad Request"});
            }
            value=header.value;

        }        
    }
    if(content_length_header_count==0)
    {
        return 0;
    }
    else
    {
        std::size_t n=0;
        auto [ptr,ec]=std::from_chars(value.data(),value.data()+value.size(),n);
        if(ec!=std::errc{}||ptr!=value.data()+value.size())
        {
            return std::unexpected(Status{400,"Bad Request"});
        }
        if(n>max_body_size)
        {
            return std::unexpected(Status{413,"Content Too Large"});
        }
        return n;
    }

}
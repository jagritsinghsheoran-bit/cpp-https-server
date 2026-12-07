#include <iostream>
#include <cstring>
#include <unistd.h>
#include <sys/types.h>   // basic system types: ssize_t, pid_t, size_t.
                         // Old Unix required it before socket headers;
                         // POSIX no longer does. Harmless, often dropped.]

#include <sys/socket.h>  // core socket API: socket, bind, listen, accept,
                         // connect, send, recv, setsockopt; sockaddr,
                         // sockaddr_storage, socklen_t; AF_*, SOCK_*,
                         // SOL_SOCKET, SO_REUSEADDR

#include <netinet/in.h>  // internet address structs: sockaddr_in,
                         // sockaddr_in6, in_addr, in6_addr; INADDR_ANY,
                         // IPPROTO_TCP, INET_ADDRSTRLEN / INET6_ADDRSTRLEN

#include <netdb.h>       // name and service lookup: getaddrinfo,
                         // freeaddrinfo, gai_strerror, getnameinfo;
                         // struct addrinfo, AI_PASSIVE, AI_CANONNAME

#include <arpa/inet.h>   // address conversion: inet_ntop, inet_pton;
                         // byte order: htons, htonl, ntohs, ntohl


#include "FileDescriptor.h"

#include <expected>
#include <memory>
#include <cerrno>

#include "http.h"
namespace constants
{
    constexpr std::size_t maxBufferSize=1024;
    constexpr int reuse =1;//for setsockopt
    constexpr int backlog=10;
    constexpr std::size_t maxRequestSize=8192;
}
enum Kind
{
    Closed,
    TooLarge,
    RecvFailed,
};
struct ReadError
{
    Kind kind;
    int err=0;
};

[[nodiscard]] std::expected<void,int> send_all(int fd,const char* buffer,std::size_t len)
{
    std::size_t sent=0;
    while(sent<len)
    {
        ssize_t n=send(fd,buffer+sent, len-sent,MSG_NOSIGNAL);
        if(n==-1)
        {
            return std::unexpected(errno);
        }
        sent+=static_cast<std::size_t>(n);
    }
    return {};
}
[[nodiscard]] std::expected<std::size_t,int> recv_some(int fd,char* buf,std::size_t len)
{
    ssize_t n=recv(fd,buf,len,0);
    if(n==-1)
    {
        return std::unexpected(errno);
    }
    return static_cast<std::size_t>(n);
}


//beejs get_in_addr
void *get_in_addr(struct sockaddr *sa)
{
    if(sa->sa_family==AF_INET)
    {
        return &(((struct sockaddr_in*)sa)->sin_addr);
    }
    return &(((struct sockaddr_in6*)sa)->sin6_addr);
}

//Error handling for the getaddrinfo function 

[[nodiscard]] std::expected<addrinfo*,int> call_getaddrinfo(const char* node,const char* service, const struct addrinfo* hints)
{
    struct addrinfo* res=nullptr;
    int rv;
    if((rv=getaddrinfo(node,service,hints,&res))!=0)
    {
        return std::unexpected(rv);
    }
    return res;
}

//socket fucntion calls with error handling as well 
[[nodiscard]] std::expected<FileDescriptor,int> try_candidate(const addrinfo* p)
{
    int raw=socket(p->ai_family,p->ai_socktype,p->ai_protocol);
    if(raw==-1)
    {
        return std::unexpected(errno);
    }
    FileDescriptor fd{raw};
    if(setsockopt(fd.get(),SOL_SOCKET,SO_REUSEADDR,&constants::reuse,sizeof(constants::reuse))==-1)
    {
        return std::unexpected(errno);
    }
    if(bind(fd.get(),p->ai_addr,p->ai_addrlen)==-1)
    {
        return std::unexpected(errno);
    }
    return fd;
}
std::expected<std::string,ReadError> read_request(const FileDescriptor& new_fd)
{
    std::string request;

    char buf[constants::maxBufferSize];//Clients incoming data

    while(!request.contains("\r\n\r\n"))
    {
        auto n=recv_some(new_fd.get(),buf,constants::maxBufferSize);
        if(!n)
        {
            ReadError err;
            err.err=n.error();
            err.kind=RecvFailed;
            return std::unexpected(err);
        }
        if(*n==0)
        {
            ReadError err;
            err.kind=Closed;
            return std::unexpected(err);
        }
        request.append(buf, *n);
        if(request.size()>constants::maxRequestSize)
        {
            ReadError err;
            err.kind=TooLarge;
            return std::unexpected(err);
        }
    }
    return request;
}
[[nodiscard]] std::expected<FileDescriptor,int> make_listener(addrinfo* list)
{
    addrinfo* p;
    int last_error=0;
    for(p=list;p!=nullptr;p=p->ai_next)
    {
        auto result=try_candidate(p);
        if(!result)
        {
            last_error=result.error();
            continue;
        }
        if (listen(result->get(), constants::backlog) == -1) {
            last_error = errno;
            continue;
        }
        return result;
    }
    return std::unexpected(last_error);
}

std::string http_response(int status, std::string_view reason, std::string_view body,bool include_body=true)
{
    std::string response = "HTTP/1.1 " + std::to_string(status) + " ";
    response += reason;
    response += "\r\n"
                "Content-Type: text/html\r\n"
                "Content-Length: " + std::to_string(body.size()) + "\r\n"
                "Connection: close\r\n"
                "\r\n";
    if(include_body)
    {
        response += body;
    }
    return response;
}

void handle_client(const FileDescriptor& new_fd)
{
    auto raw=read_request(new_fd);
    if(!raw)
    {
        switch(raw.error().kind)
        {
            case Closed:
                return;
            case TooLarge:
            {
                std::string response=http_response(431,"Request Header Fields Too Large","<h1>Error 431 Too large</h1>");
                if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
                {
                    std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
                    return;
                }
                return;
            }
            case RecvFailed:
                std::cerr<<"Recv: "<<std::strerror(raw.error().err)<<"\n";
                return;
            default:
                return;
        }
    }

    auto req=parse_request(*raw);
    if(!req)
    {
        Status s=status_for(req.error());
        std::string response=http_response(s.code,s.reason,"<h1>Error</h1>");
        if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
        {
            std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
            return;
        }
        return;  
    }
    //check if the method is supported->
    if((*req).method!=RequestMethod::Get&&(*req).method!=RequestMethod::Head)
    {
        Status s{501,"Not Implemented"};
        std::string response=http_response(s.code,s.reason,"<h1>Error</h1>");
        if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
        {
            std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
            return;
        }
        return;
    }
    if (req->request_target != "/") 
    {
        std::string response = http_response(404, "Not Found", "<h1>404 Not Found</h1>",(*req).method!=RequestMethod::Head);
        if (auto r = send_all(new_fd.get(), response.data(), response.size()); !r)
            std::cerr << "Send: " << std::strerror(r.error()) << "\n";
        return;
    }

    std::string response=http_response(200,"OK","<h1>hello from server</h1>",(*req).method!=RequestMethod::Head);
    if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
    {
        std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
        return;
    }
}
int main()
{
    char s[INET6_ADDRSTRLEN];//address of the client IPv6

    struct addrinfo hints{};
   
    struct sockaddr_storage their_addr;
    socklen_t addr_size;

    hints.ai_family=AF_UNSPEC;//IPv4 or IPv6;
    hints.ai_socktype=SOCK_STREAM;//use stream socket
    hints.ai_flags=AI_PASSIVE;//use this laptops ip or wildcard 0.0.0.0/8080

    auto res=call_getaddrinfo(NULL,"8080",&hints);
    if(!res)
    {
        std::cerr<<"Error during DNS lookup: "<<gai_strerror(res.error())<<"\n";
        return 1;
    }

    std::unique_ptr<addrinfo,decltype(&freeaddrinfo)>servinfo(*res,&freeaddrinfo);

    auto listener=make_listener(servinfo.get());

    if(!listener)
    {
        std::cerr << "Could not create listening socket: " << std::strerror(listener.error()) << "\n";
        return 1;
    }
    FileDescriptor sockfd=std::move(*listener);
    
    while(true)
    {
        addr_size=sizeof(their_addr);
        int raw = accept(sockfd.get(), (struct sockaddr *)&their_addr, &addr_size);

        if (raw == -1)
        {
        int err = errno;                                   
        std::cerr << "accept: " << std::strerror(err) << "\n";
        continue;
        }
        FileDescriptor new_fd{raw};                            
        
        
        inet_ntop(their_addr.ss_family,get_in_addr((struct sockaddr *)&their_addr),s,sizeof(s));
        std::cout<<"Server got connection from : "<<s<<"\n";

        handle_client(new_fd);
        
        std::cout<<"Client Closed Connection ! \n";
    }
    
    return 0;
}


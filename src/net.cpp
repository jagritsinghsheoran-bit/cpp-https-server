#include "net.h"
#include <sys/time.h>
#include <netinet/tcp.h>

namespace
{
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


std::expected<std::string,ReadError> read_request(TlsConnection& conn)
{
    std::string request;

    char buf[constants::maxBufferSize];//Clients incoming data

    while(!request.contains("\r\n\r\n"))
    {
        auto n=conn.read(buf,constants::maxBufferSize);
        if(!n)
        {
            ReadError err;
            switch(n.error())
            {
                case TlsIoError::Closed:
                    err.kind=Closed;
                    break;
                case TlsIoError::Timeout:
                    err.kind=Timeout;
                    break;
                case TlsIoError::Failed:
                    err.kind=RecvFailed;
                    break;
            }
            return std::unexpected(err);           
        }
        request.append(buf,*n);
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

std::expected<void,int> set_receive_timeout(const FileDescriptor& fd,int seconds)
{
    timeval tv{};
    tv.tv_sec=seconds;
    if(setsockopt(fd.get(),SOL_SOCKET,SO_RCVTIMEO,&tv,sizeof(tv))<0)
    {
        return std::unexpected(errno);
    }
    return {};
}

//turns off Nagle's algorithm: OpenSSL writes a response as several TLS records with separate send() calls,
//and Nagle's algorithm combined with the client's delayed ACK held the last small record back for up to ~40 ms
[[nodiscard]] std::expected<void,int> set_tcp_nodelay(const FileDescriptor& fd)
{
    int one=1;
    if(setsockopt(fd.get(),IPPROTO_TCP,TCP_NODELAY,&one,sizeof(one))<0)
    {
        return std::unexpected(errno);
    }
    return {};
}


[[nodiscard]] std::expected<std::string,ReadError> read_body(TlsConnection& conn,std::string body,std::size_t body_len)
{
    char buf[constants::maxBufferSize];
    while(body.size()<body_len)
    {
        auto n=conn.read(buf,constants::maxBufferSize);
        if(!n)
        {
            ReadError err;
            switch(n.error())
            {
                case TlsIoError::Closed:
                    err.kind=Closed;
                    break;
                case TlsIoError::Timeout:
                    err.kind=Timeout;
                    break;
                case TlsIoError::Failed:
                    err.kind=RecvFailed;
                    break;
            }
            return std::unexpected(err); 
        }
        body.append(buf,*n);
    }
    return body;
}
#include "net.h"
#include <sys/time.h>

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
            err.kind=(n.error()==EAGAIN || n.error()==EWOULDBLOCK) ? Timeout : RecvFailed;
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
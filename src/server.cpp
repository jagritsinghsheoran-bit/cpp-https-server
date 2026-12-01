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
namespace constants
{
    constexpr std::size_t maxBufferSize=1024;
    constexpr int reuse =1;//for setsockopt
    constexpr int backlog=10;

}

int send_all(int fd,const char* buffer,std::size_t buffer_len,int flag)
{
    std::size_t len=0;
    while(len<buffer_len)
    {
        int placeHolder=0;
        if((placeHolder=send(fd,buffer,buffer_len-len,flag))==-1)
        {
            std::cerr<<"Error while Sending\n";
            return -1;
        }
        else
        {
            len+=placeHolder;
            std::cout<<"Completed : "<<len<<" bytes \n";
        }   
    }
    if(len>=buffer_len)
    {
        std::cout<<"Send completed : "<<buffer_len<<" bytes.\n";
        return 0;
    }
    else
    {
        std::cout<<"Could not send err\n";
        return -1;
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

std::expected<addrinfo*,int> call_getaddrinfo(const char* node,const char* service, const struct addrinfo* hints)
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
std::expected<FileDescriptor,int> try_candidate(const addrinfo* p)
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
std::expected<FileDescriptor,int> make_listener(addrinfo* list)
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
int main()
{
    char buf[constants::maxBufferSize];//Clients incoming data 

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
    
    while(1)
    {
        addr_size=sizeof(their_addr);
        FileDescriptor new_fd;//connection socket for communication
        new_fd=FileDescriptor{accept(sockfd.get(),(struct sockaddr *)&their_addr,&addr_size)};
        if(new_fd.get()==-1)
        {
            std::cout<<"Error while accepting\n";
            continue;
        }
        else
        {
            inet_ntop(their_addr.ss_family,get_in_addr((struct sockaddr *)&their_addr),s,sizeof(s));
            std::cout<<"Server got connection from : "<<s<<"\n";
            while(1)
            {
                int n=recv(new_fd.get(),buf,constants::maxBufferSize,0);
                if(n>0)
                {
                    if(send_all(new_fd.get(),buf,n,MSG_NOSIGNAL)==-1)
                    {
                        std::cerr<<"Error while sending messege from server !!\n";
                        break;
                    }   
                }
                else if(n==0)
                {
                    break;
                }
                else
                {
                    std::cerr<<"Error While recieveing !\n";
                    break;
                }
            }
             std::cout<<"Client Closed Connection ! \n";
        }
    }
    return 0;
}
 

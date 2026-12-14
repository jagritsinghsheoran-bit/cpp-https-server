#include <iostream>
#include <cstring>
#include <unistd.h>





#include <cerrno>
#include <memory>

#include "http.h"

#include "net.h"

#include "file_service.h"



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
                std::string response=build_response(error_response(431, "Request Header Fields Too Large"));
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
        std::string response=build_response(error_response(s.code,s.reason));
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
        std::string response=build_response(error_response(s.code,s.reason));
        if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
        {
            std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
            return;
        }
        return;
    }
    if (req->request_target != "/") 
    {
        std::string response = build_response(error_response(404, "Not Found"));
        if (auto r = send_all(new_fd.get(), response.data(), response.size()); !r)
            std::cerr << "Send: " << std::strerror(r.error()) << "\n";
        return;
    }
    //All checks passed for now : 
    Response temp{};
    std::string response=build_response(temp);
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


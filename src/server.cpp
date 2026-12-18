#include <iostream>
#include <cstring>
#include <unistd.h>
#include <thread>
#include <cerrno>
#include <memory>
#include <cstdlib>

#include "http.h"

#include "net.h"

#include "file_service.h"

#include "thread_pool.h"


Response file_error_response(FileError e)
{
    switch(e)
    {
        case FileError::Forbidden:
            return error_response(403,"Forbidden");
        case FileError::NotFound:
            return error_response(404,"Not Found");
        case FileError::ReadFailed:
            return error_response(500,"Internal Server Error");
    }
    return error_response(500, "Internal Server Error");
}
void handle_client(const FileDescriptor& new_fd,const std::filesystem::path& root)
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
    auto resolved_path=resolve_path(root,req->path);
    if(!resolved_path)
    {
        std::string response=build_response(file_error_response(resolved_path.error()));
        if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
        {
            std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
            return;
        }
        return;
    }
    auto file_body=read_file(*resolved_path);
    if(!file_body)
    {
        std::string response=build_response(file_error_response(file_body.error()));
        if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
        {
            std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
            return;
        }
        return;
    }
    
    //All checks passed for now : 
    Response temp{};
    temp.body=std::move(*file_body);
    temp.headers.push_back({"Content-Type", std::string{get_content_type(resolved_path->string())}});
    std::string response=build_response(temp, req->method != RequestMethod::Head);
    if(auto r=send_all(new_fd.get(),response.data(),response.size());!r)
    {
        std::cerr<<"Send: "<<std::strerror(r.error())<<"\n";
        return;
    }
}

const char* get_option(int argc,char* argv[],std::string_view name)
{
    for(int i=1;i+1<argc;++i)
    {
        if(argv[i]==name)
        {
            return argv[i+1];
        }
        
    }
    return nullptr;
}
int main(int argc,char* argv[])
{
    std::filesystem::path root = "www";
    int threads = std::thread::hardware_concurrency();

    if (threads == 0) threads = 4;

    if (auto r = get_option(argc, argv, "--root"))    root = r;
    if (auto t = get_option(argc, argv, "--threads")) threads = std::atoi(t);

    if (threads == 0||threads<1||threads>1024)
    {
        std::cerr << "Invalid --threads value\n";
        return 1;
    }


    std::error_code ec;
    root = std::filesystem::canonical(root, ec);
    if (ec || !std::filesystem::is_directory(root, ec))
    {
        std::cerr << "Document root not found: "  <<"\n";
        return 1;
    }

    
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

    //everything finalized create the thread pool : 

    ThreadPool thread_pool(static_cast<std::size_t>(threads),[&root](const FileDescriptor& fd){
        handle_client(fd,root);
    });

    std::cout << "Serving " << root.string() << " with " << threads << " threads on http://localhost:8080\n";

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
        auto t=set_receive_timeout(new_fd,5);
        if(!t)
        {
            int err=t.error();
            std::cerr<<"timout: "<<std::strerror(err)<<"\n";
            continue;
        }
        inet_ntop(their_addr.ss_family,get_in_addr((struct sockaddr *)&their_addr),s,sizeof(s));
        std::cout<<"Server got connection from : "<<s<<"\n";
        thread_pool.submit(std::move(new_fd));
        
    }
    
    return 0;
}


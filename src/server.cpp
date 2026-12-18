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

constexpr int first_request_timeout=5;//seconds to wait for the first request on a new connection
constexpr int keep_alive_timeout=2;//seconds to wait for the next request on a keep-alive connection

bool send_response(const FileDescriptor& fd,const Response& r,bool include_body,bool keep_alive)
{
    std::string response =build_response(r,include_body,keep_alive);
    if(auto s=send_all(fd.get(),response.data(),response.size());!s)
    {
        //a client hanging up mid-response is normal, not an error worth logging
        if(s.error()!=EPIPE&&s.error()!=ECONNRESET)
        {
            std::cerr<<"Send: "<<std::strerror(s.error())<<"\n";
        }
        return false;
    }
    return true;
}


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
void handle_client(const FileDescriptor& new_fd,const std::filesystem::path& root,const ThreadPool& pool)
{
    bool timeout_shortened=false;
    while(true)
    {
        auto raw=read_request(new_fd);
        if(!raw)
        {
            switch(raw.error().kind)
            {
                case Closed:
                    return;
                case TooLarge:
                    send_response(new_fd,error_response(431,"Request Header Fields Too Large"),true,false);
                    return;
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
            send_response(new_fd,error_response(s.code,s.reason),true,false);
            return;
        }

        //check if the method is supported->
        if((*req).method!=RequestMethod::Get&&(*req).method!=RequestMethod::Head)
        {
            Status s{501,"Not Implemented"};
            send_response(new_fd,error_response(s.code,s.reason),true,false);
            return;
        }

        //bytes after the end of this request = client is pipelining -> answer this one and close
        bool pipelined=raw->size()>raw->find("\r\n\r\n")+4;
        //other clients waiting for a worker -> answer this one and close, so the worker moves on
        bool keep_alive=wants_keep_alive(*req)&&!pipelined&&!pool.has_waiting();
        bool include_body=req->method!=RequestMethod::Head;

        //404/403/500 are normal answers: build the response, send once at the bottom
        Response response{};
        auto resolved_path=resolve_path(root,req->path);
        if(!resolved_path)
        {
            response=file_error_response(resolved_path.error());
        }
        else
        {
            auto file_body=read_file(*resolved_path);
            if(!file_body)
            {
                response=file_error_response(file_body.error());
            }
            else
            {
                response.body=std::move(*file_body);
                response.headers.push_back({"Content-Type",std::string{get_content_type(resolved_path->string())}});
            }
        }

        if(!send_response(new_fd,response,include_body,keep_alive))
        {
            return;
        }
        if(!keep_alive)
        {
            return;
        }
        //between requests an idle connection gets a shorter timeout than the first request
        if(!timeout_shortened)
        {
            if(!set_receive_timeout(new_fd,keep_alive_timeout))
            {
                return;
            }
            timeout_shortened=true;
        }
        //keep-alive: loop and wait for the next request on the same connection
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

    if (threads<1||threads>1024)
    {
        std::cerr << "Invalid --threads value\n";
        return 1;
    }

    std::filesystem::path root_arg = root;//what the user typed, for the error message
    std::error_code ec;
    root = std::filesystem::canonical(root, ec);
    if (ec || !std::filesystem::is_directory(root, ec))
    {
        std::cerr << "Document root not found: " << root_arg.string() << "\n";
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

    //the handler refers to the pool it belongs to. this is safe: workers only run the handler for a
    //submitted connection, and submit() is called after the constructor has finished
    ThreadPool thread_pool(static_cast<std::size_t>(threads),[&root,&thread_pool](const FileDescriptor& fd){
        handle_client(fd,root,thread_pool);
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
        auto t=set_receive_timeout(new_fd,first_request_timeout);
        if(!t)
        {
            int err=t.error();
            std::cerr<<"timeout: "<<std::strerror(err)<<"\n";
            continue;
        }
        inet_ntop(their_addr.ss_family,get_in_addr((struct sockaddr *)&their_addr),s,sizeof(s));
        std::cout<<"Server got connection from : "<<s<<"\n";
        thread_pool.submit(std::move(new_fd));

    }

    return 0;
}
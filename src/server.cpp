#include <iostream>
#include <cstring>
#include <unistd.h>
#include <thread>
#include <cerrno>
#include <memory>
#include <cstdlib>
#include <csignal>

#include "http.h"

#include "net.h"

#include "file_service.h"

#include "thread_pool.h"

#include "tls.h"

#include "like_counter.h"

constexpr int first_request_timeout=5;//seconds to wait for the first request on a new connection
constexpr int keep_alive_timeout=2;//seconds to wait for the next request on a keep-alive connection

bool send_response(TlsConnection& conn,const Response& r,bool include_body,bool keep_alive)
{
    std::string response =build_response(r,include_body,keep_alive);
    return conn.write_all(response.data(),response.size()).has_value();

}
Response not_found_response(const std::filesystem::path& root)
{
    auto file_404=read_file(root/"404.html");
    if(!file_404)
    {
        return error_response(404,"Not Found");
    }
    else
    {
        Response r;
        r.status_code=404;
        r.reason="Not Found";
        r.headers.push_back({"Content-Type","text/html; charset=utf-8"});
        r.body=std::move(*file_404);
        return r;
    }
}
Response file_error_response(FileError e,const std::filesystem::path& root)
{
    switch(e)
    {
        case FileError::Forbidden:
            return error_response(403,"Forbidden");
        case FileError::NotFound:
            return not_found_response(root);
        case FileError::ReadFailed:
            return error_response(500,"Internal Server Error");
    }
    return error_response(500, "Internal Server Error");
}


void serve_requests(TlsConnection& conn,const FileDescriptor& new_fd,const std::filesystem::path& root,const ThreadPool& pool,LikeCounter& likes)
{
    bool timeout_shortened=false;
    while(true)
    {
        auto raw=read_request(conn);
        if(!raw)
        {
            switch(raw.error().kind)
            {
                case Closed:
                    return;
                case TooLarge:
                    send_response(conn,error_response(431,"Request Header Fields Too Large"),true,false);
                    return;
                case RecvFailed:
                    std::cerr<<"TLS read failed\n";
                    return;
                default:
                    return;
            }
        }

        auto req=parse_request(*raw);
        if(!req)
        {
            Status s=status_for(req.error());
            send_response(conn,error_response(s.code,s.reason),true,false);
            return;
        }
        auto body_len=body_length(*req);
        if(!body_len)
        {
            Status s=body_len.error();
            send_response(conn,error_response(s.code,s.reason),true,false);
            return;
        }
        std::size_t header_end=raw->find("\r\n\r\n")+4;
        std::string already=raw->substr(header_end);//get the body -> the part after \r\n\r\n
        if(*body_len>0)
        {
            auto body=read_body(conn,already,*body_len);
            if(!body)
            {
                return;
            }
            else
            {
                already=std::move(*body);
            }
        }
        req->body=already.substr(0,*body_len);
        bool pipelined=already.size()>*body_len;
        //other clients waiting for a worker -> answer this one and close, so the worker moves on
        bool keep_alive=wants_keep_alive(*req)&&!pipelined&&!pool.has_waiting();
        bool include_body=req->method!=RequestMethod::Head;
        if(req->path=="/api/likes")
        {
            Response r{};
            if(req->method==RequestMethod::Post)
            {
                auto n=likes.like();
                if(!n)
                {
                    std::cerr<<"like failed: "<<n.error()<<"\n";
                    r=error_response(500,"Internal Server Error");
                }
                else
                {
                    r.body="{\"likes\":"+std::to_string(*n)+"}";
                }
            }
            else if(req->method==RequestMethod::Get||req->method==RequestMethod::Head)
            {
                r.body="{\"likes\":"+std::to_string(likes.count())+"}";
            }
            else
            {
                r=error_response(405,"Method Not Allowed");
                r.headers.push_back({"Allow","GET, HEAD, POST"});
            }
            if(r.status_code==200)
            {
                r.headers.push_back({"Content-Type","application/json"});
                r.headers.push_back({"Cache-Control","no-store"});
            }
            if(!send_response(conn,r,include_body,keep_alive)||!keep_alive)
            {
                return;
            }
            continue;
        }
        //check if the method is supported->
        if((*req).method!=RequestMethod::Get&&(*req).method!=RequestMethod::Head)
        {
            Response r=error_response(405,"Method Not Allowed");
            r.headers.push_back({"Allow","GET, HEAD"});
            send_response(conn,r,true,false);
            return;
        }



        //404/403/500 are normal answers: build the response, send once at the bottom
        Response response{};
        auto resolved_path=resolve_path(root,req->path);
        if(!resolved_path)
        {
            response=file_error_response(resolved_path.error(),root);
        }
        else
        {
            auto file_body=read_file(*resolved_path);
            if(!file_body)
            {
                response=file_error_response(file_body.error(),root);
            }
            else
            {
                response.body=std::move(*file_body);
                response.headers.push_back({"Content-Type",std::string{get_content_type(resolved_path->string())}});
            }
        }

        if(!send_response(conn,response,include_body,keep_alive))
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
void handle_client(const FileDescriptor& new_fd,SSL_CTX* tls_ctx,const std::filesystem::path& root,const ThreadPool& pool,LikeCounter& likes)
{
    auto conn=TlsConnection::accept(tls_ctx,new_fd.get());
    if(!conn)
    {
        return;
    }
    serve_requests(*conn,new_fd,root,pool,likes);
    conn->shutdown();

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
    signal(SIGPIPE,SIG_IGN);

    std::filesystem::path root = "www";
    std::filesystem::path cert="certs/cert.pem";
    std::filesystem::path key="certs/key.pem";
    std::filesystem::path data="data";
    const char* port="8080";
    int threads = std::thread::hardware_concurrency();

    if (threads == 0) threads = 4;

    if (auto r = get_option(argc, argv, "--root"))    root = r;
    if (auto t = get_option(argc, argv, "--threads")) threads = std::atoi(t);
    if (auto c=get_option(argc,argv,"--cert"))  cert=c;
    if (auto k=get_option(argc,argv,"--key"))    key=k;
    if (auto p=get_option(argc,argv,"--port"))  port=p;
    if (auto d=get_option(argc,argv,"--data"))   data=d;
    std::error_code ec;
    std::filesystem::create_directories(data,ec);
    if(ec)
    {
        std::cerr<<"Can't create data directory "<<data.string()<<": "<<ec.message()<<"\n";
        return 1;
    }
    auto opened = LikeCounter::open(data/"likes.txt");
    if(!opened)
    {
        std::cerr<<"Like counter: "<<opened.error()<<"\n";
        return 1;
    }
    auto likes=std::move(*opened);

    if (threads<1||threads>1024)
    {
        std::cerr << "Invalid --threads value\n";
        return 1;
    }

    std::filesystem::path root_arg = root;//what the user typed, for the error message
    root = std::filesystem::canonical(root, ec);
    if (ec || !std::filesystem::is_directory(root, ec))
    {
        std::cerr << "Document root not found: " << root_arg.string() << "\n";
        return 1;
    }

    auto ctx=make_tls_context(cert,key);
    if(!ctx)
    {
        std::cerr<<"TLS setup failed: "<<ctx.error()<<"\n";
        return 1;
    }

    SslCtxPtr tls_ctx=std::move(*ctx);//its an std::expected object cant use as is just move to explicit type 


    char s[INET6_ADDRSTRLEN];//address of the client IPv6
    struct addrinfo hints{};

    struct sockaddr_storage their_addr;
    socklen_t addr_size;

    hints.ai_family=AF_UNSPEC;//IPv4 or IPv6;
    hints.ai_socktype=SOCK_STREAM;//use stream socket
    hints.ai_flags=AI_PASSIVE;//use this laptops ip or wildcard 0.0.0.0/8080

    auto res=call_getaddrinfo(NULL,port,&hints);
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
    ThreadPool thread_pool(static_cast<std::size_t>(threads),[&root,&thread_pool,&tls_ctx,&likes](const FileDescriptor& fd){
        handle_client(fd,tls_ctx.get(),root,thread_pool,*likes);
    });

    std::cout<<"Serving "<<root.string()<<" with "<<threads<<" threads on https://localhost:"<<port<<"\n";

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
        //send each TLS record at once instead of letting Nagle's algorithm hold the last small one
        //back until the client's delayed ACK (up to ~40 ms); only an optimisation, so keep serving if it fails
        if(auto nd=set_tcp_nodelay(new_fd);!nd)
        {
            std::cerr<<"TCP_NODELAY: "<<std::strerror(nd.error())<<"\n";
        }
        inet_ntop(their_addr.ss_family,get_in_addr((struct sockaddr *)&their_addr),s,sizeof(s));
        std::cout<<"Server got connection from : "<<s<<"\n";
        thread_pool.submit(std::move(new_fd));

    }

    return 0;
}
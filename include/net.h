#pragma once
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
#include <expected>
#include <string>
#include <cstddef>


#include "FileDescriptor.h"

#include "tls.h"




namespace constants
{
    constexpr std::size_t maxBufferSize=8192;
    constexpr int reuse =1;//for setsockopt
    constexpr int backlog=SOMAXCONN;
    constexpr std::size_t maxRequestSize=8192;
}

enum Kind
{
    Closed,
    TooLarge,
    RecvFailed,
    Timeout,
};
struct ReadError
{
    Kind kind=RecvFailed;
    int err=0;
};




void *get_in_addr(struct sockaddr *sa);

[[nodiscard]] std::expected<addrinfo*,int> call_getaddrinfo(const char* node,const char* service, const struct addrinfo* hints);

[[nodiscard]] std::expected<FileDescriptor,int> make_listener(addrinfo* list);

std::expected<void,int> set_receive_timeout(const FileDescriptor& fd,int seconds);

[[nodiscard]] std::expected<void,int> set_tcp_nodelay(const FileDescriptor& fd);


[[nodiscard]] std::expected<std::string,ReadError> read_request(TlsConnection& conn);


[[nodiscard]] std::expected<std::string,ReadError> read_body(TlsConnection& conn,std::string body,std::size_t body_len);
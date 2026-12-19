#pragma once

#include <openssl/ssl.h>
#include <memory>
#include <expected>
#include <filesystem>
#include <string>
#include <openssl/err.h>

enum class TlsIoError
{
    Closed,
    Timeout,
    Failed,
};
std::string tls_error_string();
using SslCtxPtr=std::unique_ptr<SSL_CTX,decltype(&SSL_CTX_free)>;
using SslPtr=std::unique_ptr<SSL,decltype(&SSL_free)>;

[[nodiscard]] std::expected<SslCtxPtr,std::string> make_tls_context(const std::filesystem::path& cert,const std::filesystem::path& key);


class TlsConnection
{
    public:
        TlsConnection(SslPtr ssl); // use TlsConnection::accept() to create a 
        // connection; this one doesn't do the handshake


        [[nodiscard]]static std::expected<TlsConnection,std::string> accept(SSL_CTX* ctx,int fd);
        [[nodiscard]]std::expected<std::size_t,TlsIoError> read(char* buf,std::size_t len);
        [[nodiscard]]std::expected<void,TlsIoError> write_all(const char* buf,std::size_t len);


        void shutdown();
    private:
        SslPtr m_ssl;

};
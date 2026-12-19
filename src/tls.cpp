#include "tls.h"
#include <cerrno>
std::string tls_error_string()
{
        char buf[256];
        ERR_error_string_n(ERR_get_error(),buf,sizeof(buf));
        return buf;
}
//The context part certs and keys

[[nodiscard]] std::expected<SslCtxPtr,std::string> make_tls_context(const std::filesystem::path& cert,const std::filesystem::path& key)
{
    SslCtxPtr ctx{SSL_CTX_new(TLS_server_method()),&SSL_CTX_free};
    if(!ctx)
    {
        return std::unexpected("SSL_CTX new failed: "+tls_error_string());
    }
    //set protocol version 
    SSL_CTX_set_min_proto_version(ctx.get(),TLS1_2_VERSION);//basically never fails
    SSL_CTX_set_options(ctx.get(),SSL_OP_IGNORE_UNEXPECTED_EOF);//plain disconnect → SSL_ERROR_ZERO_RETURN

     if (SSL_CTX_use_certificate_chain_file(ctx.get(), cert.c_str()) != 1) 
     {
        return std::unexpected("loading certificate: "+cert.string()+": "+tls_error_string());
     }
     if (SSL_CTX_use_PrivateKey_file(ctx.get(), key.c_str(), SSL_FILETYPE_PEM) <= 0)
     {
        return std::unexpected("loading private key: "+key.string()+": "+tls_error_string());

     }
     if (SSL_CTX_check_private_key(ctx.get())!=1)
     {
        return std::unexpected("private key does not match certificate: "+tls_error_string());

     }

     return ctx;
}


//creating a ssl object

[[nodiscard]] std::expected<TlsConnection,std::string> TlsConnection::accept(SSL_CTX* ctx,int fd)
{
    SslPtr ssl{SSL_new(ctx),&SSL_free};
    if(!ssl)
    {
        return std::unexpected("SSL_new: "+tls_error_string());
    }
    if(SSL_set_fd(ssl.get(),fd)!=1)
    {
        return std::unexpected("SSL_set_fd: "+tls_error_string());
    }
    ERR_clear_error();
    int r=SSL_accept(ssl.get());
    if(r!=1)
    {
        return std::unexpected("Handshake: "+tls_error_string());
    }
    return TlsConnection{std::move(ssl)};
}

TlsConnection::TlsConnection(SslPtr ssl)
    :m_ssl{std::move(ssl)}
{

}

[[nodiscard]]std::expected<std::size_t,TlsIoError> TlsConnection::read(char* buf,std::size_t len)
{
    ERR_clear_error();
    int r=SSL_read(m_ssl.get(),buf,len);
    int saved_errno=errno;
    if(r>0)
    {
        return r;
    }
    int err=SSL_get_error(m_ssl.get(),r);
    
    switch(err)
    {
        case SSL_ERROR_ZERO_RETURN:
            return std::unexpected(TlsIoError::Closed);
        case SSL_ERROR_WANT_READ:
            return std::unexpected(TlsIoError::Timeout);
        case SSL_ERROR_SYSCALL:
            if(saved_errno==EAGAIN||saved_errno==EWOULDBLOCK)
            {
                return std::unexpected(TlsIoError::Timeout);
            }
            if(saved_errno==0)
            {
                return std::unexpected(TlsIoError::Closed);    // older OpenSSL: plain EOF
            }
            return std::unexpected(TlsIoError::Failed);
        default:
            return std::unexpected(TlsIoError::Failed);
    }
}

[[nodiscard]]std::expected<void,TlsIoError> TlsConnection::write_all(const char* buf,std::size_t len)
{
    std::size_t sent=0;
    while(sent<len)
    {
        ERR_clear_error();
        int n=SSL_write(m_ssl.get(),buf+sent,len-sent);
        if(n<=0)
        {
            return std::unexpected(TlsIoError::Failed);
        }
        sent+=n;
    }
    return{};
}
void TlsConnection::shutdown()
{
    if(m_ssl)
    {
        SSL_shutdown(m_ssl.get());
    }
}
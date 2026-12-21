#include "file_service.h"

#include <unordered_map>
#include <string>
#include <vector>
#include <ranges>
#include <fstream>
#include <iterator>
#include <cctype>
std::string_view get_content_type(const std::string_view path)
{
    static const std::unordered_map<std::string, std::string> content_types = {
    {".html", "text/html; charset=utf-8"},
    {".htm",  "text/html; charset=utf-8"},
    {".css",  "text/css; charset=utf-8"},
    {".js",   "text/javascript; charset=utf-8"},
    {".json", "application/json"},
    {".txt",  "text/plain; charset=utf-8"},
    {".png",  "image/png"},
    {".jpg",  "image/jpeg"},
    {".jpeg", "image/jpeg"},
    {".gif",  "image/gif"},
    {".svg",  "image/svg+xml"},
    {".ico",  "image/x-icon"},
    {".pdf",  "application/pdf"},
    {".xml",  "application/xml"},
    {".woff2","font/woff2"}};
    
    //return the last part after and including '.'
    std::string ext=std::filesystem::path(path).extension().string();
    for(auto& c :ext)
    {
        c=static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    }

    auto it =content_types.find(ext);
    if(it!=content_types.end())
    {
        return it->second;
    }
    return "application/octet-stream";//unknown type downloaded by browser
}



std::expected<std::filesystem::path,FileError> resolve_path(const std::filesystem::path& root,std::string_view path)
{
    //rules 
    //1. split at '/' inspect each file name (segment)
    //2. any segement with ..   forbiddent
    //3. strip leading / 
    //4. if result empty or ends with / -> append index.html 
    //5. full=root/relative
    //6. return final path 
    //7. segment cant start with . 

    std::error_code ec;

    if (path.empty() || path.front() != '/')
    {
         return std::unexpected(FileError::Forbidden);
    }
    std::vector<std::string>paths;
    paths =path | std::views::split('/') | std::ranges::to<std::vector<std::string>>();

    for(const auto& segment:paths)
    {
        if(segment=="..")
        {
            return std::unexpected(FileError::Forbidden);
        }
        if(!segment.empty()&&segment[0]=='.')
        {
            return std::unexpected(FileError::NotFound);
        }
    }
    auto full=root/path.substr(1);
    auto canonical_root=std::filesystem::weakly_canonical(root,ec);
    if (ec)
        return std::unexpected(FileError::NotFound);
    
    
    /*
    Because we need a consistent reference point when checking whether a requested file
     is inside our document root.
    */
    auto real=std::filesystem::weakly_canonical(full,ec);
    if (ec)
        return std::unexpected(FileError::NotFound);
    auto relative=std::filesystem::relative(real,canonical_root,ec);
    if (ec)
        return std::unexpected(FileError::NotFound);

    if (relative.empty() || *relative.begin() == "..")
    {
        return std::unexpected(FileError::Forbidden);
    }
    /*
    - relative.empty() checks whether the relative path is empty.
    - *relative.begin() gets the first component of the relative path.
    - == ".." checks whether that first component represents going up a directory.*/
    if(!std::filesystem::exists(real,ec))
    {
        if (ec)
            return std::unexpected(FileError::NotFound);
        return std::unexpected(FileError::NotFound);//does not exist at all     
    }
    if(std::filesystem::is_directory(real,ec))
    {
            if (ec)
                return std::unexpected(FileError::NotFound);
            real /= "index.html";

            real = std::filesystem::weakly_canonical(real,ec);
            if (ec)
                return std::unexpected(FileError::NotFound);

            auto relative = std::filesystem::relative(real, canonical_root,ec);
            if (ec)
                return std::unexpected(FileError::NotFound);

            if (relative.empty() || *relative.begin() == "..")
                return std::unexpected(FileError::Forbidden);
    }
    if(!std::filesystem::is_regular_file(real,ec))
    {
        if (ec)
            return std::unexpected(FileError::NotFound);
        return std::unexpected(FileError::Forbidden);
    }
    return real;
}


std::expected<std::string,FileError> read_file(const std::filesystem::path& file)
{
    
    std::ifstream read_file(file,std::ios::binary);
    //std::ios::binary prevents Windows text-mode transformations, such as converting \r\n to \n

    if(!read_file)
    {
        return std::unexpected(FileError::ReadFailed);
    }
    std::string content{std::istreambuf_iterator<char>(read_file),std::istreambuf_iterator<char>()};
    if(read_file.bad())
    {
        return std::unexpected(FileError::ReadFailed);
    }
    return content;    
}
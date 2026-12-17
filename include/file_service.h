#pragma once
#include <filesystem>
#include <expected>
#include <string>
#include <string_view>

enum class FileError
{
    Forbidden,  //'..' outside the root/not a regular file  403 
    NotFound,   //Missing,hidden file   404
    ReadFailed, //any other read error(server side)  500
};
std::string_view get_content_type(const std::string_view path);

std::expected<std::filesystem::path,FileError> resolve_path(const std::filesystem::path& root,std::string_view path);

std::expected<std::string,FileError> read_file(const std::filesystem::path& file );




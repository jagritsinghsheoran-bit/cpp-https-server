#pragma once 

#include <cstdint>
#include <expected>
#include <filesystem>
#include <memory>
#include <mutex>
#include <string>



class LikeCounter
{
    private:
        std::uint64_t m_count;//the like count 
        std::filesystem::path m_file;
        mutable std::mutex m_mutex;

    public:
        [[nodiscard]]static std::expected<std::unique_ptr<LikeCounter>,std::string> open(const std::filesystem::path& path);
        std::uint64_t count()const;
        [[nodiscard]] std::expected<std::uint64_t,std::string>like();

        //explicit constructor used in the open function 
        explicit LikeCounter(std::filesystem::path file,std::uint64_t count=0);
};

#include <fstream>

#include "like_counter.h"
#include <iostream>



LikeCounter::LikeCounter(std::filesystem::path file,std::uint64_t count)
    :m_count{count},m_file{file}
{

}
[[nodiscard]] std::expected<std::unique_ptr<LikeCounter>,std::string> LikeCounter::open(const std::filesystem::path& path)
{
    if(!std::filesystem::exists(path))
    {
        //file does not exist must mean first run 
        //so set the count to 0 right and return the object with count and the given path
        //object is a um uniqueptr holding a LikeCounter object 
        //why is it a uniqueptr cause = LikeCounter objects cant be moved or copied cause of the mutex so we must pass a pointer to them 

        return std::make_unique<LikeCounter>(path,0);
    }
    //path exists so check if it holds a valid count 

    std::ifstream in(path);
    if(!in)//check if the open worked
    {
        return std::unexpected("Cant open "+path.string());
    }

    std::uint64_t n;
    if(!(in>>n))
    {
        return std::unexpected("Corrupt counter file: "+path.string());
    }
    //n now holds the like count 
    return std::make_unique<LikeCounter>(path,n);
}


std::uint64_t LikeCounter::count()const//check and return the no of likes in the file thats it 
{
    {
        std::lock_guard lock(m_mutex);//lock before reading still able to lock even though the function is constant : hence the use of mutable
        return m_count;
    }
}


[[nodiscard]] std::expected<std::uint64_t,std::string>LikeCounter::like()//increase the like counter by one and return the updated count as well 
{
    std::lock_guard lock(m_mutex);//locked for the whole function 
    std::uint64_t next_count=m_count+1;
    auto tmp=m_file;
    tmp+=".tmp";
    {
        std::ofstream out(tmp,std::ios::trunc);
        out<<next_count<<"\n";
        out.flush();
        if(!out)
        {
            return std::unexpected("Write error");
        }
    }
    std::error_code ec;
    std::filesystem::rename(tmp,m_file,ec);
    if(ec)
    {
        return std::unexpected("Rename errro");
    }
    m_count=next_count;
    return next_count;
}



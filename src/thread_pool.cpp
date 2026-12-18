#include "thread_pool.h"

/*
1.main accepts a connection and calls submit;

2.submit puts it in the queue and wakes a worker;

3.the worker pops it and calls m_handler(fd), which runs the lambda, which runs 
handle_client(fd, root).in the constructor 
*/

ThreadPool::ThreadPool(std::size_t thread_count,std::function<void(const FileDescriptor&)> handler)
    :m_handler{std::move(handler)}
{
    m_threads.reserve(thread_count);
    for(std::size_t i=0;i<thread_count;++i)
    {
        
        m_threads.emplace_back([this]{
            while(true)
            {
                FileDescriptor fd;
                {
                std::unique_lock<std::mutex> lock(m_queue_mutex);

                m_cv.wait(lock,[this]{
                    return !m_queue.empty()||m_stop;
                });//sleep when no work and no shutdown 

                if(m_stop&&m_queue.empty())
                {
                    return;
                }
                fd=std::move(m_queue.front());
                m_queue.pop();
                }
                m_handler(fd);
            }
        });
        
    }

}

ThreadPool::~ThreadPool()
{
    {
        std::lock_guard<std::mutex> lock(m_queue_mutex);
        m_stop = true;                      
    }
    m_cv.notify_all();  

    for (auto& t : m_threads)
    {
        t.join();
    }                                   
}

void ThreadPool::submit(FileDescriptor fd)
{
    {
        std::unique_lock<std::mutex> lock(m_queue_mutex);
        m_queue.emplace(std::move(fd));
    }
    m_cv.notify_one();
}

bool ThreadPool::has_waiting() const
{
    std::lock_guard<std::mutex> lock(m_queue_mutex);
    return !m_queue.empty();
}

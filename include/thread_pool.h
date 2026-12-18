#pragma once
#include <thread>
#include <vector>
#include <queue>
#include <mutex>
#include <condition_variable>
#include <functional> 

#include "FileDescriptor.h"

class ThreadPool
{
    private:
        std::vector<std::thread>m_threads;
        std::queue<FileDescriptor>m_queue;
        mutable std::mutex m_queue_mutex;
        std::condition_variable m_cv;
        std::function<void(const FileDescriptor&)> m_handler;
        bool m_stop=false;


    public:
        ThreadPool(std::size_t thread_count,std::function<void(const FileDescriptor&)> handler);
        ~ThreadPool();

        ThreadPool(const ThreadPool&) = delete;
        ThreadPool& operator=(const ThreadPool&) = delete;

        void submit(FileDescriptor fd);

        bool has_waiting() const;//true if connections are waiting in the queue for a worker

};
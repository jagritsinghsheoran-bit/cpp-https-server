cmake_minimum_required(VERSION 3.20)
project(cpp_https_server VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Debug)
endif()

set(SANITIZER_FLAGS -fsanitize=address,undefined -fno-omit-frame-pointer)

find_package(Threads REQUIRED)

# libraries
add_library(net src/net.cpp src/FileDescriptor.cpp)
add_library(http src/http.cpp)
add_library(files src/file_service.cpp)

# executables
add_executable(server src/server.cpp src/thread_pool.cpp)
target_link_libraries(server PRIVATE net http files Threads::Threads)

add_executable(client examples/client.cpp)

# shared settings for every target
foreach(target net http files server client)
    target_include_directories(${target} PUBLIC include)
    target_compile_options(${target} PRIVATE
        -Wall -Wextra -Wpedantic
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
    target_link_options(${target} PRIVATE
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
endforeach()
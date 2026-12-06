cmake_minimum_required(VERSION 3.20)

project(cpp_https_server
    VERSION 0.1.0
    LANGUAGES CXX
)

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Write build/compile_commands.json so clangd (VS Code) finds include/
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Default to a Debug build when no build type is given
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Debug)
endif()

# Sanitizers: only in Debug builds
set(SANITIZER_FLAGS -fsanitize=address,undefined -fno-omit-frame-pointer)

# HTTP parsing: no socket code, shared by the server and (later) the tests
add_library(http
    src/http.cpp
)
target_include_directories(http PUBLIC include)

add_executable(server
    src/server.cpp
    src/FileDescriptor.cpp
)
target_link_libraries(server PRIVATE http)

add_executable(client
    src/client.cpp
)

foreach(target http server client)
    target_include_directories(${target} PRIVATE include)
    target_compile_options(${target} PRIVATE
        -Wall
        -Wextra
        -Wpedantic
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
    target_link_options(${target} PRIVATE
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
endforeach()
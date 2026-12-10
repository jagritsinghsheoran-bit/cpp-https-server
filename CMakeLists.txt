cmake_minimum_required(VERSION 3.20)

project(cpp_https_server
    VERSION 0.1.0
    LANGUAGES CXX
)

enable_testing()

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

# ---------- libraries ----------

# net: all socket code (listening, sending, receiving) and FileDescriptor
add_library(net
    src/net.cpp
    src/FileDescriptor.cpp
)
target_include_directories(net PUBLIC include)

# http: request parsing, no socket code
add_library(http
    src/http.cpp
)
target_include_directories(http PUBLIC include)

# ---------- programs ----------

add_executable(server
    src/server.cpp
)
target_link_libraries(server PRIVATE net http)

add_executable(client
    src/client.cpp
)

# ---------- tests ----------

add_executable(http_test
    tests/http_test.cpp
)
target_link_libraries(http_test PRIVATE http)
add_test(NAME http_test COMMAND http_test)

# ---------- settings for every target ----------

foreach(target net http server client http_test)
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
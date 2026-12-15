cmake_minimum_required(VERSION 3.20)
project(cpp_https_server VERSION 0.1.0 LANGUAGES CXX)

enable_testing()

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Debug)
endif()

set(SANITIZER_FLAGS -fsanitize=address,undefined -fno-omit-frame-pointer)

# libraries
add_library(net src/net.cpp src/FileDescriptor.cpp)
add_library(http src/http.cpp)
add_library(files src/file_service.cpp)

# executables
add_executable(server src/server.cpp)
target_link_libraries(server PRIVATE net http files)

add_executable(client src/client.cpp)

# tests
add_executable(http_test tests/http_test.cpp)
target_link_libraries(http_test PRIVATE http)
add_test(NAME http_test COMMAND http_test)

# shared settings for every target
foreach(target net http files server client http_test)
    target_include_directories(${target} PUBLIC include)
    target_compile_options(${target} PRIVATE
        -Wall -Wextra -Wpedantic
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
    target_link_options(${target} PRIVATE
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
endforeach()
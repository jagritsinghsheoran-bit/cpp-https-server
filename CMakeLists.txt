cmake_minimum_required(VERSION 3.20)
# Refuse to run with a CMake older than 3.20. Commands behave slightly
# differently between versions; this pins the behavior this file expects.

project(cpp_https_server
    VERSION 0.1.0
    LANGUAGES CXX
)
# Name the project, give it a version, and say it's C++ ("CXX").
# CMake now finds your C++ compiler and checks that it works.

enable_testing()
# Turn on CMake's test support, so add_test() below registers tests
# and the `ctest` command knows how to run them.

set(CMAKE_CXX_STANDARD 23)              # compile as C++23 (-std=c++23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)     # error out if the compiler can't do C++23
set(CMAKE_CXX_EXTENSIONS OFF)           # standard C++, not the GNU dialect (gnu++23)

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
# Write build/compile_commands.json: the exact compile command for every
# file. clangd (VS Code) reads it to know about include/ and C++23.

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Debug)
endif()
# If you didn't choose a build type, use Debug: debug info, no optimisation.

set(SANITIZER_FLAGS -fsanitize=address,undefined -fno-omit-frame-pointer)
# A variable holding three flags, written once and reused below.

# ---------- the targets: things CMake builds ----------

add_library(http src/http.cpp)
# A LIBRARY called http: compiled code with no main(), meant to be linked
# into programs. The parser lives here so both the server and the tests can use it.

target_include_directories(http PUBLIC include)
# http's headers are in include/. PUBLIC = "and anything that links http
# needs this folder too", so the server and tests find http.h automatically.

add_executable(server src/server.cpp src/FileDescriptor.cpp)
# A PROGRAM called server, built from these two .cpp files.
target_link_libraries(server PRIVATE http)
# Link the http library into server, so server.cpp can call parse_request().

add_executable(client src/client.cpp)
# The stage 1 client. It doesn't use the parser, so it isn't linked to http.

add_executable(http_test tests/http_test.cpp)
# The TEST program: its own main() that runs your CHECKs.
target_link_libraries(http_test PRIVATE http)
# It tests the parser, so it links http, exactly like the server does.

add_test(NAME http_test COMMAND http_test)
# Register it with ctest: "a test named http_test; run the program http_test".
# ctest counts the test as passed if the program exits with 0, failed otherwise.

# ---------- settings shared by every target ----------

foreach(target http server client http_test)
# Run the block below once per name, with ${target} set to each in turn.

    target_include_directories(${target} PRIVATE include)
    # Every target can find the headers in include/.

    target_compile_options(${target} PRIVATE
        -Wall -Wextra -Wpedantic                  # warnings
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>     # sanitizers, only in Debug
    )

    target_link_options(${target} PRIVATE
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
    # Sanitizers need the flags at link time too (they bring a runtime library).
    # On the http library this has no effect: it isn't linked by itself, it's
    # linked into the programs, which get these options themselves.

endforeach()
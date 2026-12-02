#LEARNING CMAKE IGNORE COMMENTS <3

cmake_minimum_required(VERSION 3.20)
# Refuse to run with a CMake older than 3.20. Features change between versions,
# so this guarantees everything below behaves as written. Always the first line.

project(cpp_https_server
    VERSION 0.1.0
    LANGUAGES CXX
)
# Names the project, gives it a version number, and says it's C++ ("CXX").
# CMake then finds your C++ compiler (clang++ or g++) and checks that it works.

set(CMAKE_CXX_STANDARD 23)
# Compile as C++23. CMake turns this into the -std=c++23 flag for you.
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# If the compiler can't do C++23, stop with an error instead of silently
# falling back to an older standard.
set(CMAKE_CXX_EXTENSIONS OFF)
# Use standard C++ (-std=c++23), not the GNU dialect (-std=gnu++23),
# so the code doesn't accidentally depend on compiler-specific extras.

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
# Write build/compile_commands.json: the exact compile command for every file.
# clangd in VS Code reads it to know about include/ and C++23. This is what
# fixed the red underlines earlier.

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Debug)
endif()
# If you didn't choose a build type (-DCMAKE_BUILD_TYPE=...), use Debug.
# Debug = debug info (-g), no optimisation: easier to inspect and step through.

set(SANITIZER_FLAGS -fsanitize=address,undefined -fno-omit-frame-pointer)
# Store three compiler flags in a variable, so they're written once and reused:
#   -fsanitize=address      catch out-of-bounds access, use-after-free, leaks
#   -fsanitize=undefined    catch undefined behaviour (overflow, bad casts, ...)
#   -fno-omit-frame-pointer keep enough info for readable stack traces in reports

add_executable(server
    src/server.cpp
    src/FileDescriptor.cpp
)
# Define a program ("target") called server, built from these two .cpp files.
# Every .cpp the program needs must be listed, or linking fails
# (that was the "undefined reference to FileDescriptor" error earlier).

add_executable(client
    src/client.cpp
)
# A second program, client, built from one file.

foreach(target server client)
# Repeat the block below twice: once with ${target} = server, once with client.
# Saves writing the same three settings twice.

    target_include_directories(${target} PRIVATE include)
    # Add include/ to the header search path (the -Iinclude flag), so
    # #include "FileDescriptor.h" is found.

    target_compile_options(${target} PRIVATE
        -Wall
        -Wextra
        -Wpedantic
        # Warnings: common mistakes, extra checks, and strict standard C++.
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
        # The sanitizer flags, but ONLY in a Debug build (explained below).
    )

    target_link_options(${target} PRIVATE
        $<$<CONFIG:Debug>:${SANITIZER_FLAGS}>
    )
    # The same flags at the LINK step. Sanitizers include a runtime library
    # that must be linked in; without this you'd get "undefined reference
    # to __asan_..." errors.

endforeach()
# End of the repeated block.
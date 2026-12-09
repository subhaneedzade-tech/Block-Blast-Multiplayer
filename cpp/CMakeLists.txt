cmake_minimum_required(VERSION 3.16)
project(BlockBlastCPP LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Engine + LAN discovery unit tests (no SDL2 dependency)
add_executable(block_blast_tests
    block_blast_engine.cpp
    lan_room_network.cpp
    test_engine.cpp
)

# Cross-platform SDL2 app (Desktop + Emscripten Mobile/Web + Android APK)
if(EMSCRIPTEN)
    add_executable(block_blast_web
        block_blast_engine.cpp
        main.cpp
    )
    set_target_properties(block_blast_web PROPERTIES SUFFIX ".html")
    target_compile_options(block_blast_web PRIVATE -O2 -sUSE_SDL=2)
    target_link_options(block_blast_web PRIVATE
        -sUSE_SDL=2
        -sALLOW_MEMORY_GROWTH=1
        --shell-file "${CMAKE_CURRENT_SOURCE_DIR}/web_shell.html"
    )
else()
    find_package(SDL2 REQUIRED)
    add_executable(block_blast
        block_blast_engine.cpp
        lan_room_network.cpp
        main.cpp
    )
    target_link_libraries(block_blast PRIVATE SDL2::SDL2)
    if(WIN32)
        target_link_libraries(block_blast PRIVATE ws2_32)
    endif()
endif()

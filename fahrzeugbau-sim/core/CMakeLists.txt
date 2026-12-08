# Baut den engine-unabhaengigen Simulationskern ausserhalb von Unreal und fuehrt die Tests aus.
#   cmake -S . -B build && cmake --build build && ctest --test-dir build --output-on-failure
cmake_minimum_required(VERSION 3.16)
project(FzbSimCore CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(FZB_CORE_DIR ${CMAKE_CURRENT_SOURCE_DIR}/../unreal/WerkstattSim/Source/FzbSimCore)
add_library(fzbcore STATIC
  ${FZB_CORE_DIR}/Private/WeldModel.cpp
  ${FZB_CORE_DIR}/Private/Evaluation.cpp
  ${FZB_CORE_DIR}/Private/DutyCycle.cpp
  ${FZB_CORE_DIR}/Private/Scenario.cpp)
target_include_directories(fzbcore PUBLIC ${FZB_CORE_DIR}/Public)
if(MSVC)
  target_compile_options(fzbcore PRIVATE /W4 /utf-8)
else()
  target_compile_options(fzbcore PRIVATE -Wall -Wextra -Wpedantic -Werror)
endif()

add_executable(fzbcore_tests tests/test_core.cpp)
target_link_libraries(fzbcore_tests fzbcore)
target_compile_definitions(fzbcore_tests PRIVATE FZB_TESTDATA="${CMAKE_CURRENT_SOURCE_DIR}/testdata")

add_executable(fzbcore_golden tests/golden.cpp)
target_link_libraries(fzbcore_golden fzbcore)

enable_testing()
add_test(NAME core COMMAND fzbcore_tests)
# Regression: Die Bewertung der Szenarien darf sich nur bewusst aendern.
# Nach einer gewollten Modellaenderung: fzbcore_golden testdata/scenarios.csv > testdata/weld_golden.json
add_test(NAME golden
  COMMAND ${CMAKE_COMMAND} -DGOLDEN=$<TARGET_FILE:fzbcore_golden>
          -DCSV=${CMAKE_CURRENT_SOURCE_DIR}/testdata/scenarios.csv
          -DREF=${CMAKE_CURRENT_SOURCE_DIR}/testdata/weld_golden.json
          -DOUT=${CMAKE_CURRENT_BINARY_DIR}/weld_golden_current.json
          -P ${CMAKE_CURRENT_SOURCE_DIR}/tests/compare_golden.cmake)

#pragma once

#include "../include/router.h"
#include <string>

namespace Platform
{
    bool registerApiFromFile(
        const char *sourceFile,
        const std::string &method,
        RouteHandler handler);
}

#define PLATFORM_JOIN_INNER(a, b) a##b
#define PLATFORM_JOIN(a, b) PLATFORM_JOIN_INNER(a, b)

#define PLATFORM_REGISTER_GET(handler)                                 \
    namespace                                                          \
    {                                                                  \
        const bool PLATFORM_JOIN(platform_get_registered_, __LINE__) = \
            Platform::registerApiFromFile(__FILE__, "GET", handler);   \
    }

#define PLATFORM_REGISTER_POST(handler)                                 \
    namespace                                                           \
    {                                                                   \
        const bool PLATFORM_JOIN(platform_post_registered_, __LINE__) = \
            Platform::registerApiFromFile(__FILE__, "POST", handler);   \
    }
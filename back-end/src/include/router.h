#pragma once

#include "platform.h"
#include <string>

namespace Platform
{
    using RouteHandler = Response (*)(const Request &);

    bool registerRoute(
        const std::string &method,
        const std::string &path,
        RouteHandler handler);

    Response dispatch(const Request &request);
}

namespace API
{
    namespace Users
    {
        Platform::Response GET(const Platform::Request &request);
        Platform::Response POST(const Platform::Request &request);
    }

    namespace Posts
    {
        Platform::Response GET(const Platform::Request &request);
    }
}
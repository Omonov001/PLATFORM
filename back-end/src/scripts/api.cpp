#include "api.h"

namespace Platform
{
    bool registerApiFromFile(
        const char *sourceFile,
        const std::string &method,
        RouteHandler handler)
    {
        if (!sourceFile || !handler)
            return false;

        std::string file = sourceFile;

        size_t slash = file.find_last_of("/\\");

        if (slash != std::string::npos)
            file = file.substr(slash + 1);

        size_t dot = file.find_last_of('.');

        if (dot != std::string::npos)
            file = file.substr(0, dot);

        if (file.empty())
            return false;

        std::string route = "/api/" + file;

        return registerRoute(method, route, handler);
    }
}
#include "router.h"
#include <map>
#include <utility>

namespace Platform
{
    using RouteKey = std::pair<std::string, std::string>;

    static std::map<RouteKey, RouteHandler> &getRoutes()
    {
        static std::map<RouteKey, RouteHandler> routes;
        return routes;
    }

    bool registerRoute(
        const std::string &method,
        const std::string &path,
        RouteHandler handler)
    {
        if (!handler)
            return false;

        auto &routes = getRoutes();

        return routes.emplace(
                         RouteKey{method, path},
                         handler)
            .second;
    }

    Response dispatch(const Request &request)
    {
        auto &routes = getRoutes();

        auto it = routes.find(
            RouteKey{request.method, request.path});

        if (it != routes.end())
            return it->second(request);

        // Route mavjud, lekin HTTP method noto'g'ri.
        for (const auto &route : routes)
        {
            if (route.first.second == request.path)
            {
                return Response::json(
                    R"({"error":"Method Not Allowed"})",
                    405);
            }
        }

        return Response::json(
            R"({"error":"Route Not Found"})",
            404);
    }
}
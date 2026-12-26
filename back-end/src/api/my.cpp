#include "../scripts/api.h"

namespace API
{
    namespace My
    {
        Platform::Response GET(const Platform::Request &request)
        {
            return Platform::Response::json(
                R"({
                    "success": true,
                    "route": "/api/my",
                    "method": "GET",
                    "name": "Ismoilxon"
                })");
        }

        Platform::Response POST(const Platform::Request &request)
        {
            return Platform::Response::json(
                R"({
                    "success": true,
                    "message": "User POST request received"
                })",
                201);
        }
    }
}

// AUTOMATIC ROUTE REGISTRATION
PLATFORM_REGISTER_GET(API::My::GET);
PLATFORM_REGISTER_POST(API::My::POST);
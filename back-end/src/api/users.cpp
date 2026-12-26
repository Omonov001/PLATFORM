#include "../scripts/api.h"

namespace API
{
    namespace Users
    {
        Platform::Response GET(const Platform::Request &request)
        {
            return Platform::Response::json(
                R"({
                    "success": true,
                    "route": "/api/users",
                    "method": "GET",
                    "users": [
                        {
                            "id": 1,
                            "name": "Ismoilxon"
                        },
                        {
                            "id": 2,
                            "name": "Developer"
                        }
                    ]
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
PLATFORM_REGISTER_GET(API::Users::GET);
PLATFORM_REGISTER_POST(API::Users::POST);
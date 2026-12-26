#include "../scripts/api.h"

namespace API
{
    namespace Posts
    {

        Platform::Response GET(const Platform::Request &request)
        {
            return Platform::Response::json(
                R"({
            "success": true,
            "route": "/api/posts",
            "posts": [
                {
                    "id": 1,
                    "title": "First PLATFORM post"
                },
                {
                    "id": 2,
                    "title": "Second PLATFORM post"
                }
            ]
        })");
        }

    }
}

PLATFORM_REGISTER_GET(API::Posts::GET);
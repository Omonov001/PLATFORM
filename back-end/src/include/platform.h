
#pragma once

#include <string>
#include <map>

namespace Platform
{

    struct Request
    {
        std::string method;
        std::string path;
        std::string query;
        std::string body;

        std::map<std::string, std::string> headers;
    };

    struct Response
    {
        int status = 200;
        std::string contentType = "application/json";
        std::string body;

        static Response json(
            const std::string &data,
            int status = 200)
        {
            Response response;
            response.status = status;
            response.contentType = "application/json";
            response.body = data;
            return response;
        }

        static Response text(
            const std::string &data,
            int status = 200)
        {
            Response response;
            response.status = status;
            response.contentType = "text/plain";
            response.body = data;
            return response;
        }
    };

}

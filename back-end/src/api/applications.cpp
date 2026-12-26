
#include "../scripts/api.h"
#include "../core/application/application.h"

#include <filesystem>
#include <string>

namespace fs = std::filesystem;

namespace API::Applications
{
    const std::string PROJECTS_PATH = "D:/PLATFORM Applications";

    std::string escapeJson(const std::string &value)
    {
        std::string result;

        for (char c : value)
        {
            if (c == '"' || c == '\\')
                result += '\\';

            if (c == '\n')
                result += "\\n";
            else if (c == '\r')
                result += "\\r";
            else
                result += c;
        }

        return result;
    }

    Platform::Response GET(const Platform::Request &)
    {
        try
        {
            fs::create_directories(PROJECTS_PATH);

            std::string json = R"({"success":true,"projects":[)";
            bool first = true;

            for (const auto &entry : fs::directory_iterator(PROJECTS_PATH))
            {
                if (!entry.is_directory())
                    continue;

                std::string name = entry.path().filename().string();

                if (!fs::exists(entry.path() / "application.platform"))
                    continue;

                if (!first)
                    json += ",";

                json += R"({"name":")" + escapeJson(name) +
                        R"(","type":"application"})";

                first = false;
            }

            json += "]}";

            return Platform::Response::json(json);
        }
        catch (...)
        {
            return Platform::Response::json(
                R"({"success":false,"projects":[]})", 500);
        }
    }

    Platform::Response POST(const Platform::Request &request)
    {
        std::string name = "My First App";

        size_t pos = request.body.find("\"name\"");

        if (pos != std::string::npos)
        {
            size_t start = request.body.find('"', pos + 6);
            size_t end = request.body.find('"', start + 1);

            if (start != std::string::npos && end != std::string::npos)
                name = request.body.substr(start + 1, end - start - 1);
        }

        bool success = PLATFORM::createApplication(
            PROJECTS_PATH,
            name);

        if (!success)
        {
            return Platform::Response::json(
                R"({"success":false,"message":"Creation failed"})", 400);
        }

        return Platform::Response::json(
            R"({"success":true,"message":"Application created"})", 201);
    }
}

PLATFORM_REGISTER_GET(API::Applications::GET);
PLATFORM_REGISTER_POST(API::Applications::POST);

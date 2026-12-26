#include "application.h"
#include <filesystem>
#include <fstream>

namespace fs = std::filesystem;

namespace PLATFORM
{
    bool createApplication(
        const std::string& path,
        const std::string& name)
    {
        try
        {
            fs::path root = fs::path(path) / name;

            if (fs::exists(root))
                return false;

            fs::create_directories(root / "src");
            fs::create_directories(root / "assets");
            fs::create_directories(root / "public");

            std::ofstream config(root / "application.platform");

            config << "{\n"
                   << "  \"name\": \"" << name << "\",\n"
                   << "  \"type\": \"application\",\n"
                   << "  \"version\": \"0.1.0\"\n"
                   << "}";

            return config.good();
        }
        catch (...)
        {
            return false;
        }
    }
}
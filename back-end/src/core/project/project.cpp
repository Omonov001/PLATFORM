#include "project.h"
#include <filesystem>
#include <fstream>

namespace fs = std::filesystem;

namespace PLATFORM
{

    bool createProject(
        const std::string &path,
        const std::string &name)
    {
        try
        {
            fs::path root = fs::path(path) / name;

            if (fs::exists(root))
                return false;

            fs::create_directories(root / "Assets");
            fs::create_directories(root / "Scenes");
            fs::create_directories(root / "Settings");
            fs::create_directories(root / "Cache");

            std::ofstream file(root / (name + ".platform"));

            file << "{\n"
                 << "  \"name\": \"" << name << "\",\n"
                 << "  \"type\": \"2D\",\n"
                 << "  \"version\": \"0.1.0\"\n"
                 << "}";

            return file.good();
        }
        catch (...)
        {
            return false;
        }
    }

}
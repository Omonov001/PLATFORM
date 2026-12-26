#include "application.h"
#include <filesystem>
#include <fstream>
#include "../../include/name.h"

namespace fs = std::filesystem;

namespace PLATFORM
{
    bool createApplication(
        const std::string& path,
        const std::string& name)
    {
        if (!isValidName(name))
            return false;

        try
        {
            fs::path root = fs::path(path) / name;

            fs::create_directories(fs::path(path));

            // Papka bor bo'lsa false qaytaradi (ikki so'rov bir vaqtda kelsa ham)
            if (!fs::create_directory(root))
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
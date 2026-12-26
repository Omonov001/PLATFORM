#include "project.h"
#include <filesystem>
#include <fstream>
#include "../../include/name.h"

namespace fs = std::filesystem;

namespace PLATFORM
{

    bool createProject(
        const std::string &path,
        const std::string &name)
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
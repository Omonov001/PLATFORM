#pragma once

#include <string>

namespace PLATFORM
{
    // Nom faqat bitta papka nomi bo'lsin: "..", "/", "C:\\" kabilar o'tmaydi
    inline bool isValidName(const std::string &name)
    {
        if (name.empty() || name.size() > 64)
            return false;

        if (name.front() == ' ' || name.back() == ' ' || name.back() == '.')
            return false;

        for (unsigned char c : name)
        {
            if (c < 32)
                return false;
        }

        return name.find_first_of("<>:\"/\\|?*") == std::string::npos;
    }
}


#include <iostream>
#include "server.h"

int main()
{
    std::cout << "Starting PLATFORM Core..." << std::endl;

    return Platform::startServer(6000);
}


#include <iostream>
#include <string>
#include <sstream>
#include <algorithm>
#include <cctype>
#include <winsock2.h>
#include <ws2tcpip.h>

#include "platform.h"
#include "router.h"
#include "server.h"

#pragma comment(lib, "ws2_32.lib")

namespace
{

    const size_t MAX_REQUEST_SIZE = 1024 * 1024;

    std::string lower(std::string value)
    {
        std::transform(
            value.begin(),
            value.end(),
            value.begin(),
            [](unsigned char c)
            {
                return static_cast<char>(std::tolower(c));
            });

        return value;
    }

    bool sendAll(SOCKET socket, const std::string &data)
    {
        size_t sent = 0;

        while (sent < data.size())
        {
            int result = send(
                socket,
                data.data() + sent,
                static_cast<int>(data.size() - sent),
                0);

            if (result <= 0)
                return false;

            sent += result;
        }

        return true;
    }

    std::string getHeader(
        const std::string &headers,
        const std::string &target)
    {
        std::istringstream stream(headers);
        std::string line;

        std::getline(stream, line);

        while (std::getline(stream, line))
        {
            if (!line.empty() && line.back() == '\r')
                line.pop_back();

            size_t colon = line.find(':');

            if (colon == std::string::npos)
                continue;

            std::string name = lower(line.substr(0, colon));

            if (name == lower(target))
            {
                size_t start = line.find_first_not_of(" \t", colon + 1);

                if (start == std::string::npos)
                    return "";

                return line.substr(start);
            }
        }

        return "";
    }

    bool receiveRequest(SOCKET client, std::string &raw)
    {
        char buffer[4096];
        size_t headerEnd = std::string::npos;
        size_t expectedSize = 0;

        while (true)
        {
            int received = recv(
                client,
                buffer,
                sizeof(buffer),
                0);

            if (received <= 0)
                return false;

            raw.append(buffer, received);

            if (raw.size() > MAX_REQUEST_SIZE)
                return false;

            if (headerEnd == std::string::npos)
            {
                headerEnd = raw.find("\r\n\r\n");

                if (headerEnd != std::string::npos)
                {
                    std::string headers = raw.substr(0, headerEnd);

                    std::string transfer = lower(
                        getHeader(headers, "Transfer-Encoding"));

                    if (transfer.find("chunked") != std::string::npos)
                        return false;

                    std::string length = getHeader(
                        headers,
                        "Content-Length");

                    size_t bodyLength = 0;

                    if (!length.empty())
                    {
                        try
                        {
                            size_t used = 0;
                            bodyLength = std::stoull(length, &used);

                            if (used != length.size())
                                return false;
                        }
                        catch (...)
                        {
                            return false;
                        }
                    }

                    if (bodyLength > MAX_REQUEST_SIZE - headerEnd - 4)
                        return false;

                    expectedSize = headerEnd + 4 + bodyLength;
                }
            }

            if (headerEnd != std::string::npos &&
                raw.size() >= expectedSize)
            {
                raw.resize(expectedSize);
                return true;
            }
        }
    }

    bool parseRequest(
        const std::string &raw,
        Platform::Request &request)
    {
        size_t headerEnd = raw.find("\r\n\r\n");

        if (headerEnd == std::string::npos)
            return false;

        std::string headers = raw.substr(0, headerEnd);

        std::istringstream stream(headers);
        std::string requestLine;

        if (!std::getline(stream, requestLine))
            return false;

        std::istringstream firstLine(requestLine);

        std::string target;
        std::string version;

        if (!(firstLine >> request.method >> target >> version))
            return false;

        size_t queryPosition = target.find('?');

        request.path = target.substr(0, queryPosition);

        if (queryPosition != std::string::npos)
            request.query = target.substr(queryPosition + 1);

        std::string line;

        while (std::getline(stream, line))
        {
            if (!line.empty() && line.back() == '\r')
                line.pop_back();

            size_t colon = line.find(':');

            if (colon == std::string::npos)
                continue;

            std::string name = lower(line.substr(0, colon));

            size_t start = line.find_first_not_of(" \t", colon + 1);

            std::string value =
                start == std::string::npos
                    ? ""
                    : line.substr(start);

            request.headers[name] = value;
        }

        request.body = raw.substr(headerEnd + 4);

        return true;
    }

    std::string statusText(int status)
    {
        switch (status)
        {
        case 200:
            return "OK";
        case 201:
            return "Created";
        case 400:
            return "Bad Request";
        case 404:
            return "Not Found";
        case 405:
            return "Method Not Allowed";
        case 413:
            return "Payload Too Large";
        case 500:
            return "Internal Server Error";
        default:
            return "Response";
        }
    }

    void handleClient(SOCKET client)
    {
        std::string raw;

        if (!receiveRequest(client, raw))
        {
            auto response = Platform::Response::json(
                R"({"error":"Invalid or unsupported HTTP request"})",
                400);

            std::string output =
                "HTTP/1.1 400 Bad Request\r\n"
                "Content-Type: application/json\r\n"
                "Content-Length: " +
                std::to_string(response.body.size()) + "\r\n"
                                                       "Connection: close\r\n\r\n" +
                response.body;

            sendAll(client, output);
            return;
        }

        Platform::Request request;

        if (!parseRequest(raw, request))
        {
            std::string body = R"({"error":"Invalid HTTP request"})";

            std::string output =
                "HTTP/1.1 400 Bad Request\r\n"
                "Content-Type: application/json\r\n"
                "Content-Length: " +
                std::to_string(body.size()) + "\r\n"
                                              "Connection: close\r\n\r\n" +
                body;

            sendAll(client, output);
            return;
        }

        std::cout
            << "[BACKEND] "
            << request.method
            << " "
            << request.path
            << std::endl;

        Platform::Response response;

        try
        {
            response = Platform::dispatch(request);
        }
        catch (...)
        {
            response = Platform::Response::json(
                R"({"error":"Internal Server Error"})",
                500);
        }

        std::string output =
            "HTTP/1.1 " +
            std::to_string(response.status) +
            " " + statusText(response.status) + "\r\n" +

            "Content-Type: " + response.contentType + "\r\n" +

            "Content-Length: " +
            std::to_string(response.body.size()) + "\r\n" +

            "Connection: close\r\n\r\n" +

            response.body;

        sendAll(client, output);
    }

    // Bir vaqtda ishlaydigan ulanishlar soni
    const LONG MAX_CLIENTS = 64;
    const DWORD CLIENT_TIMEOUT_MS = 5000;
    HANDLE clientSlots = nullptr;

    DWORD WINAPI clientThread(LPVOID parameter)
    {
        SOCKET client = static_cast<SOCKET>(reinterpret_cast<UINT_PTR>(parameter));

        try
        {
            handleClient(client);
        }
        catch (...)
        {
            std::cerr << "Client thread error!" << std::endl;
        }

        closesocket(client);
        ReleaseSemaphore(clientSlots, 1, nullptr);
        return 0;
    }

    void serveInThread(SOCKET client)
    {
        // Jim turib olgan ulanish serverni band qilib qo'ymasin
        DWORD timeout = CLIENT_TIMEOUT_MS;
        const char *value = reinterpret_cast<const char *>(&timeout);
        setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, value, sizeof(timeout));
        setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, value, sizeof(timeout));

        WaitForSingleObject(clientSlots, INFINITE);

        HANDLE thread = CreateThread(
            nullptr,
            0,
            clientThread,
            reinterpret_cast<LPVOID>(static_cast<UINT_PTR>(client)),
            0,
            nullptr);

        if (!thread)
        {
            closesocket(client);
            ReleaseSemaphore(clientSlots, 1, nullptr);
            return;
        }

        CloseHandle(thread);
    }

}

namespace Platform
{

    int startServer(int port)
    {
        WSADATA data;

        if (WSAStartup(MAKEWORD(2, 2), &data) != 0)
        {
            std::cerr << "WSAStartup failed!" << std::endl;
            return 1;
        }

        SOCKET server = socket(
            AF_INET,
            SOCK_STREAM,
            IPPROTO_TCP);

        if (server == INVALID_SOCKET)
        {
            WSACleanup();
            return 1;
        }

        sockaddr_in address{};

        address.sin_family = AF_INET;
        address.sin_addr.s_addr = inet_addr("127.0.0.1");
        address.sin_port = htons(port);

        if (bind(
                server,
                reinterpret_cast<sockaddr *>(&address),
                sizeof(address)) == SOCKET_ERROR)
        {
            std::cerr << "Backend bind failed!" << std::endl;

            closesocket(server);
            WSACleanup();

            return 1;
        }

        if (listen(server, SOMAXCONN) == SOCKET_ERROR)
        {
            closesocket(server);
            WSACleanup();
            return 1;
        }

        clientSlots = CreateSemaphoreA(nullptr, MAX_CLIENTS, MAX_CLIENTS, nullptr);

        if (!clientSlots)
        {
            closesocket(server);
            WSACleanup();
            return 1;
        }

        std::cout << "\n====================================\n";
        std::cout << "       MY-PLATFORM BACKEND 2.0\n";
        std::cout << "====================================\n";
        std::cout << "Status: ONLINE\n";
        std::cout << "Port: " << port << "\n";
        std::cout << "Mode: MODULAR ROUTING\n";
        std::cout << "====================================\n";

        while (true)
        {
            SOCKET client = accept(server, nullptr, nullptr);

            if (client == INVALID_SOCKET)
                continue;

            serveInThread(client);
        }

        closesocket(server);
        WSACleanup();

        return 0;
    }

}

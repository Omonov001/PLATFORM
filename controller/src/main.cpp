#include <iostream>
#include <string>
#include <algorithm>
#include <cctype>
#include <cstdlib>

#include <winsock2.h>
#include <ws2tcpip.h>

#pragma comment(lib, "ws2_32.lib")

#pragma comment(linker, "/SUBSYSTEM:CONSOLE")

const int CONTROLLER_PORT = 5000;
const int BACKEND_PORT = 6000;

const size_t MAX_REQUEST_SIZE = 1024 * 1024;
const size_t MAX_RESPONSE_SIZE = 8 * 1024 * 1024;

// =====================================
// UTILITIES
// =====================================

std::string toLower(std::string value)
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

        if (result == SOCKET_ERROR || result == 0)
            return false;

        sent += result;
    }

    return true;
}

void sendError(SOCKET client, int status, const std::string &message)
{
    std::string body = "{\"error\":\"" + message + "\"}";

    std::string response =
        "HTTP/1.1 " + std::to_string(status) + " " + message + "\r\n"
                                                               "Content-Type: application/json\r\n"
                                                               "Access-Control-Allow-Origin: *\r\n"
                                                               "Content-Length: " +
        std::to_string(body.size()) + "\r\n"
                                      "Connection: close\r\n"
                                      "\r\n" +
        body;

    sendAll(client, response);
}

// =====================================
// HEADER PARSER
// =====================================

std::string getHeader(
    const std::string &headers,
    const std::string &target)
{
    size_t position = 0;
    std::string wanted = toLower(target);

    while (position < headers.size())
    {
        size_t end = headers.find("\r\n", position);

        if (end == std::string::npos)
            break;

        std::string line = headers.substr(
            position,
            end - position);

        size_t colon = line.find(':');

        if (colon != std::string::npos)
        {
            std::string name = toLower(line.substr(0, colon));

            if (name == wanted)
            {
                size_t valueStart = line.find_first_not_of(
                    " \t",
                    colon + 1);

                if (valueStart == std::string::npos)
                    return "";

                return line.substr(valueStart);
            }
        }

        position = end + 2;
    }

    return "";
}

// =====================================
// READ COMPLETE HTTP REQUEST
// =====================================

bool receiveRequest(SOCKET client, std::string &request)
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

        request.append(buffer, received);

        if (request.size() > MAX_REQUEST_SIZE)
            return false;

        if (headerEnd == std::string::npos)
        {
            headerEnd = request.find("\r\n\r\n");

            if (headerEnd != std::string::npos)
            {
                std::string headers = request.substr(
                    0,
                    headerEnd);

                std::string transferEncoding = toLower(
                    getHeader(headers, "Transfer-Encoding"));

                if (transferEncoding.find("chunked") != std::string::npos)
                    return false;

                std::string length = getHeader(
                    headers,
                    "Content-Length");

                size_t contentLength = 0;

                if (!length.empty())
                {
                    try
                    {
                        contentLength = std::stoull(length);
                    }
                    catch (...)
                    {
                        return false;
                    }
                }

                if (contentLength > MAX_REQUEST_SIZE)
                    return false;

                expectedSize = headerEnd + 4 + contentLength;
            }
        }

        if (headerEnd != std::string::npos &&
            request.size() >= expectedSize)
        {
            request.resize(expectedSize);
            return true;
        }
    }
}

// =====================================
// BACKEND CONNECTION
// =====================================

std::string sendToBackend(const std::string &request)
{
    SOCKET backendSocket = socket(
        AF_INET,
        SOCK_STREAM,
        IPPROTO_TCP);

    if (backendSocket == INVALID_SOCKET)
        return "";

    DWORD timeout = 5000;

    setsockopt(
        backendSocket,
        SOL_SOCKET,
        SO_RCVTIMEO,
        reinterpret_cast<const char *>(&timeout),
        sizeof(timeout));

    sockaddr_in address{};

    address.sin_family = AF_INET;
    address.sin_addr.s_addr = inet_addr("127.0.0.1");
    address.sin_port = htons(BACKEND_PORT);

    if (connect(
            backendSocket,
            reinterpret_cast<sockaddr *>(&address),
            sizeof(address)) == SOCKET_ERROR)
    {
        closesocket(backendSocket);
        return "";
    }

    if (!sendAll(backendSocket, request))
    {
        closesocket(backendSocket);
        return "";
    }

    std::string response;
    char buffer[8192];

    while (true)
    {
        int received = recv(
            backendSocket,
            buffer,
            sizeof(buffer),
            0);

        if (received <= 0)
            break;

        response.append(buffer, received);

        if (response.size() > MAX_RESPONSE_SIZE)
        {
            response.clear();
            break;
        }
    }

    closesocket(backendSocket);

    return response;
}

// =====================================
// CORS
// =====================================

void addCorsHeaders(std::string &response)
{
    size_t headerEnd = response.find("\r\n\r\n");

    if (headerEnd == std::string::npos)
        return;

    std::string headers = toLower(
        response.substr(0, headerEnd));

    std::string cors;

    if (headers.find("access-control-allow-origin:") == std::string::npos)
    {
        cors +=
            "Access-Control-Allow-Origin: *\r\n";
    }

    if (headers.find("access-control-allow-methods:") == std::string::npos)
    {
        cors +=
            "Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS\r\n";
    }

    if (headers.find("access-control-allow-headers:") == std::string::npos)
    {
        cors +=
            "Access-Control-Allow-Headers: Content-Type, Authorization\r\n";
    }

    response.insert(headerEnd + 2, cors);
}

// =====================================
// HANDLE CLIENT
// =====================================

void handleClient(SOCKET client)
{
    std::string request;

    if (!receiveRequest(client, request))
    {
        sendError(client, 400, "Invalid Request");
        return;
    }

    size_t lineEnd = request.find("\r\n");

    std::string requestLine = request.substr(0, lineEnd);

    std::cout << "\n[REQUEST] " << requestLine << std::endl;

    // OPTIONS / CORS PREFLIGHT

    if (requestLine.find("OPTIONS ") == 0)
    {
        std::string response =
            "HTTP/1.1 204 No Content\r\n"
            "Access-Control-Allow-Origin: *\r\n"
            "Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS\r\n"
            "Access-Control-Allow-Headers: Content-Type, Authorization\r\n"
            "Access-Control-Max-Age: 86400\r\n"
            "Content-Length: 0\r\n"
            "Connection: close\r\n"
            "\r\n";

        sendAll(client, response);
        return;
    }

    // FORWARD TO BACKEND

    std::cout << "[CONTROLLER] Forwarding to backend..." << std::endl;

    std::string response = sendToBackend(request);

    if (response.empty())
    {
        sendError(client, 502, "Backend Unavailable");

        std::cout << "[ERROR] Backend unavailable!" << std::endl;
        return;
    }

    addCorsHeaders(response);

    sendAll(client, response);

    std::cout << "[SUCCESS] Response delivered!" << std::endl;
}

// =====================================
// THREADS
// =====================================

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

// =====================================
// MAIN
// =====================================

int main()
{
    WSADATA wsaData;

    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0)
    {
        std::cerr << "WSAStartup failed!" << std::endl;
        return 1;
    }

    SOCKET serverSocket = socket(
        AF_INET,
        SOCK_STREAM,
        IPPROTO_TCP);

    if (serverSocket == INVALID_SOCKET)
    {
        std::cerr << "Socket creation failed!" << std::endl;
        WSACleanup();
        return 1;
    }

    sockaddr_in address{};

    address.sin_family = AF_INET;
    address.sin_addr.s_addr = inet_addr("127.0.0.1");
    address.sin_port = htons(CONTROLLER_PORT);

    if (bind(
            serverSocket,
            reinterpret_cast<sockaddr *>(&address),
            sizeof(address)) == SOCKET_ERROR)
    {
        std::cerr << "Bind failed!" << std::endl;

        closesocket(serverSocket);
        WSACleanup();

        return 1;
    }

    if (listen(serverSocket, SOMAXCONN) == SOCKET_ERROR)
    {
        std::cerr << "Listen failed!" << std::endl;

        closesocket(serverSocket);
        WSACleanup();

        return 1;
    }

    clientSlots = CreateSemaphoreA(nullptr, MAX_CLIENTS, MAX_CLIENTS, nullptr);

    if (!clientSlots)
    {
        closesocket(serverSocket);
        WSACleanup();
        return 1;
    }

    std::cout << "\n====================================\n";
    std::cout << "       MY-PLATFORM CONTROLLER 2.0\n";
    std::cout << "====================================\n";
    std::cout << "Status: ONLINE\n";
    std::cout << "URL: http://127.0.0.1:5000\n";
    std::cout << "Backend: 127.0.0.1:6000\n";
    std::cout << "Mode: UNIVERSAL HTTP GATEWAY\n";
    std::cout << "====================================\n";

    while (true)
    {
        SOCKET client = accept(
            serverSocket,
            nullptr,
            nullptr);

        if (client == INVALID_SOCKET)
            continue;

        serveInThread(client);
    }

    closesocket(serverSocket);
    WSACleanup();

    return 0;
}
#include "lan_room_network.hpp"

#include <algorithm>
#include <cstring>
#include <sstream>

#ifdef _WIN32
  #include <winsock2.h>
  #include <ws2tcpip.h>
#else
  #include <arpa/inet.h>
  #include <fcntl.h>
  #include <netinet/in.h>
  #include <sys/socket.h>
  #include <unistd.h>
#endif

namespace blockblast {

namespace {

std::string sanitizeField(const std::string& input, size_t maxLen) {
    std::string out;
    out.reserve(std::min(input.size(), maxLen));
    for (char ch : input) {
        if (ch == '|' || ch == '\n' || ch == '\r') {
            out.push_back(' ');
        } else {
            out.push_back(ch);
        }
        if (out.size() >= maxLen) break;
    }
    return out;
}

void setNonBlocking(int fd) {
#ifdef _WIN32
    u_long mode = 1;
    ioctlsocket(fd, FIONBIO, &mode);
#else
    int flags = fcntl(fd, F_GETFL, 0);
    if (flags >= 0) {
        fcntl(fd, F_SETFL, flags | O_NONBLOCK);
    }
#endif
}

} // namespace

LanRoomNetwork::~LanRoomNetwork() {
    stop();
}

void LanRoomNetwork::closeSocket(int& fd) {
    if (fd >= 0) {
#ifdef _WIN32
        closesocket(fd);
#else
        close(fd);
#endif
        fd = -1;
    }
}

std::string LanRoomNetwork::encodeDiscoveryBeacon(const std::string& roomId,
                                                  const std::string& roomName,
                                                  int playerCount,
                                                  int maxPlayers,
                                                  uint16_t tcpPort) {
    std::ostringstream oss;
    oss << "BBROOM1|"
        << sanitizeField(roomId, 16) << "|"
        << sanitizeField(roomName, 32) << "|"
        << playerCount << "|"
        << maxPlayers << "|"
        << tcpPort;
    return oss.str();
}

bool LanRoomNetwork::decodeDiscoveryBeacon(const std::string& packet,
                                           const std::string& senderIp,
                                           uint64_t nowMs,
                                           DiscoveredRoom& outRoom) {
    std::istringstream iss(packet);
    std::string magic, roomId, roomName, pCountStr, maxPStr, portStr;

    if (!std::getline(iss, magic, '|') || magic != "BBROOM1") return false;
    if (!std::getline(iss, roomId, '|') || roomId.empty()) return false;
    if (!std::getline(iss, roomName, '|') || roomName.empty()) return false;
    if (!std::getline(iss, pCountStr, '|')) return false;
    if (!std::getline(iss, maxPStr, '|')) return false;
    if (!std::getline(iss, portStr, '|')) return false;

    try {
        outRoom.roomId = roomId;
        outRoom.roomName = roomName;
        outRoom.hostIp = senderIp;
        outRoom.playerCount = std::stoi(pCountStr);
        outRoom.maxPlayers = std::stoi(maxPStr);
        outRoom.tcpPort = static_cast<uint16_t>(std::stoi(portStr));
        outRoom.lastSeenMs = nowMs;
    } catch (...) {
        return false;
    }
    return true;
}

bool LanRoomNetwork::startHost(const std::string& roomName,
                               const std::string& hostName,
                               uint32_t matchSeed) {
    stop();
    roomId_ = "R" + std::to_string(matchSeed % 100000);
    roomName_ = sanitizeField(roomName, 32);
    localPlayerName_ = sanitizeField(hostName, 20);
    matchSeed_ = matchSeed;

    // 1. Create UDP broadcast socket for advertising room name (e.g. "Subhan Room")
    udpSock_ = static_cast<int>(socket(AF_INET, SOCK_DGRAM, 0));
    if (udpSock_ < 0) return false;

    int broadcastEnable = 1;
    setsockopt(udpSock_, SOL_SOCKET, SO_BROADCAST,
               reinterpret_cast<const char*>(&broadcastEnable), sizeof(broadcastEnable));
    setNonBlocking(udpSock_);

    // 2. Create TCP listening socket for players joining the room
    tcpListenSock_ = static_cast<int>(socket(AF_INET, SOCK_STREAM, 0));
    if (tcpListenSock_ < 0) {
        stop();
        return false;
    }

    int reuse = 1;
    setsockopt(tcpListenSock_, SOL_SOCKET, SO_REUSEADDR,
               reinterpret_cast<const char*>(&reuse), sizeof(reuse));

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_ANY);
    addr.sin_port = htons(LAN_GAME_TCP_PORT);

    if (bind(tcpListenSock_, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) < 0 ||
        listen(tcpListenSock_, MAX_PLAYERS_PER_ROOM) < 0) {
        stop();
        return false;
    }
    setNonBlocking(tcpListenSock_);

    players_.push_back({"host", localPlayerName_, 0, 0, false, true});
    hosting_ = true;
    connected_ = true;
    return true;
}

bool LanRoomNetwork::startDiscovery() {
    stop();
    udpSock_ = static_cast<int>(socket(AF_INET, SOCK_DGRAM, 0));
    if (udpSock_ < 0) return false;

    int reuse = 1;
    setsockopt(udpSock_, SOL_SOCKET, SO_REUSEADDR,
               reinterpret_cast<const char*>(&reuse), sizeof(reuse));

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_ANY);
    addr.sin_port = htons(LAN_DISCOVERY_PORT);

    if (bind(udpSock_, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) < 0) {
        stop();
        return false;
    }

    setNonBlocking(udpSock_);
    discovering_ = true;
    return true;
}

void LanRoomNetwork::sendBeaconPacket() {
    if (udpSock_ < 0 || !hosting_) return;
    const std::string payload = encodeDiscoveryBeacon(
        roomId_, roomName_, static_cast<int>(players_.size()),
        MAX_PLAYERS_PER_ROOM, LAN_GAME_TCP_PORT);

    sockaddr_in dst{};
    dst.sin_family = AF_INET;
    dst.sin_port = htons(LAN_DISCOVERY_PORT);
    dst.sin_addr.s_addr = htonl(INADDR_BROADCAST); // 255.255.255.255

    sendto(udpSock_, payload.data(), payload.size(), 0,
           reinterpret_cast<const sockaddr*>(&dst), sizeof(dst));
}

std::vector<DiscoveredRoom> LanRoomNetwork::pollDiscoveredRooms(uint64_t nowMs) {
    if (!discovering_ || udpSock_ < 0) return discovered_;

    char buf[256];
    sockaddr_in sender{};
    socklen_t senderLen = sizeof(sender);

    while (true) {
        ssize_t n = recvfrom(udpSock_, buf, sizeof(buf) - 1, 0,
                             reinterpret_cast<sockaddr*>(&sender), &senderLen);
        if (n <= 0) break;
        buf[n] = '\0';

        char ipStr[INET_ADDRSTRLEN] = "0.0.0.0";
        inet_ntop(AF_INET, &sender.sin_addr, ipStr, sizeof(ipStr));

        DiscoveredRoom room;
        if (decodeDiscoveryBeacon(std::string(buf), ipStr, nowMs, room)) {
            auto it = std::find_if(discovered_.begin(), discovered_.end(),
                                   [&](const DiscoveredRoom& r) { return r.roomId == room.roomId; });
            if (it != discovered_.end()) {
                *it = room;
            } else {
                discovered_.push_back(room);
            }
        }
    }

    // Expire rooms silent for > 5 seconds
    discovered_.erase(
        std::remove_if(discovered_.begin(), discovered_.end(),
                       [nowMs](const DiscoveredRoom& r) {
                           return nowMs > r.lastSeenMs && (nowMs - r.lastSeenMs) > 5000;
                       }),
        discovered_.end());

    return discovered_;
}

bool LanRoomNetwork::joinRoom(const DiscoveredRoom& room, const std::string& playerName) {
    stop();
    localPlayerName_ = sanitizeField(playerName, 20);
    roomId_ = room.roomId;
    roomName_ = room.roomName;

    int sock = static_cast<int>(socket(AF_INET, SOCK_STREAM, 0));
    if (sock < 0) return false;

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(room.tcpPort);
    inet_pton(AF_INET, room.hostIp.c_str(), &addr.sin_addr);

    if (connect(sock, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) < 0) {
        closeSocket(sock);
        return false;
    }

    setNonBlocking(sock);
    peerTcpSocks_.push_back(sock);
    connected_ = true;
    return true;
}

void LanRoomNetwork::sendScoreUpdate(int score, int combo, bool gameOver) {
    if (!connected_) return;
    std::ostringstream oss;
    oss << "SCORE|" << localPlayerName_ << "|" << score << "|" << combo << "|" << (gameOver ? 1 : 0) << "\n";
    const std::string msg = oss.str();

    for (int fd : peerTcpSocks_) {
        send(fd, msg.data(), msg.size(), 0);
    }
}

void LanRoomNetwork::tick(uint64_t nowMs) {
    if (hosting_) {
        if (nowMs - lastBeaconSentMs_ >= 1000) {
            sendBeaconPacket();
            lastBeaconSentMs_ = nowMs;
        }
        if (tcpListenSock_ >= 0) {
            sockaddr_in clientAddr{};
            socklen_t len = sizeof(clientAddr);
            int clientFd = static_cast<int>(
                accept(tcpListenSock_, reinterpret_cast<sockaddr*>(&clientAddr), &len));
            if (clientFd >= 0) {
                setNonBlocking(clientFd);
                peerTcpSocks_.push_back(clientFd);
                const std::string welcome = "SEED|" + std::to_string(matchSeed_) + "\n";
                send(clientFd, welcome.data(), welcome.size(), 0);
            }
        }
    }
}

void LanRoomNetwork::stop() {
    closeSocket(udpSock_);
    closeSocket(tcpListenSock_);
    for (int& fd : peerTcpSocks_) {
        closeSocket(fd);
    }
    peerTcpSocks_.clear();
    discovered_.clear();
    players_.clear();
    hosting_ = false;
    discovering_ = false;
    connected_ = false;
}

} // namespace blockblast

#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace blockblast {

constexpr uint16_t LAN_DISCOVERY_PORT = 7778;
constexpr uint16_t LAN_GAME_TCP_PORT = 7777;
constexpr int MAX_PLAYERS_PER_ROOM = 4;

struct DiscoveredRoom {
    std::string roomId;
    std::string roomName;   // e.g. "Subhan Room"
    std::string hostIp;
    uint16_t tcpPort = LAN_GAME_TCP_PORT;
    int playerCount = 1;
    int maxPlayers = MAX_PLAYERS_PER_ROOM;
    uint64_t lastSeenMs = 0;
};

struct RoomPlayerState {
    std::string playerId;
    std::string playerName;
    int score = 0;
    int combo = 0;
    bool gameOver = false;
    bool isHost = false;
};

// Cross-platform zero-internet Hotspot/Wi-Fi LAN discovery & TCP sync
class LanRoomNetwork {
public:
    LanRoomNetwork() = default;
    ~LanRoomNetwork();

    LanRoomNetwork(const LanRoomNetwork&) = delete;
    LanRoomNetwork& operator=(const LanRoomNetwork&) = delete;

    // Host: create room (e.g. "Subhan Room"), broadcast over UDP 7778, accept TCP on 7777
    bool startHost(const std::string& roomName, const std::string& hostName, uint32_t matchSeed);

    // Client: listen on UDP 7778 for active rooms on the same Hotspot / Wi-Fi
    bool startDiscovery();
    std::vector<DiscoveredRoom> pollDiscoveredRooms(uint64_t nowMs);

    // Client: connect to selected room over TCP (e.g. "Subhan Room")
    bool joinRoom(const DiscoveredRoom& room, const std::string& playerName);

    // Broadcast own score / receive peers' live scores
    void sendScoreUpdate(int score, int combo, bool gameOver);
    void tick(uint64_t nowMs);
    void stop();

    // Packet serialization helpers (used both on wire and in unit tests)
    static std::string encodeDiscoveryBeacon(const std::string& roomId,
                                             const std::string& roomName,
                                             int playerCount,
                                             int maxPlayers,
                                             uint16_t tcpPort);
    static bool decodeDiscoveryBeacon(const std::string& packet,
                                      const std::string& senderIp,
                                      uint64_t nowMs,
                                      DiscoveredRoom& outRoom);

    bool isHosting() const { return hosting_; }
    bool isConnected() const { return connected_; }
    uint32_t matchSeed() const { return matchSeed_; }
    const std::vector<RoomPlayerState>& players() const { return players_; }

private:
    int udpSock_ = -1;
    int tcpListenSock_ = -1;
    std::vector<int> peerTcpSocks_;

    bool hosting_ = false;
    bool discovering_ = false;
    bool connected_ = false;

    std::string roomId_;
    std::string roomName_;
    std::string localPlayerName_;
    uint32_t matchSeed_ = 0;
    uint64_t lastBeaconSentMs_ = 0;

    std::vector<DiscoveredRoom> discovered_;
    std::vector<RoomPlayerState> players_;

    void sendBeaconPacket();
    void closeSocket(int& fd);
};

} // namespace blockblast

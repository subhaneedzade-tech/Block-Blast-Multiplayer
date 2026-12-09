#include "block_blast_engine.hpp"
#include "lan_room_network.hpp"

#include <cassert>
#include <iostream>

int main() {
    using namespace blockblast;

    // 1. Verify deterministic seeded engine produces identical trays across devices
    BlockBlastEngine hostEngine(98765);
    BlockBlastEngine guestEngine(98765);
    for (int i = 0; i < TRAY_SIZE; ++i) {
        assert(hostEngine.tray()[i]->shapeIndex == guestEngine.tray()[i]->shapeIndex);
        assert(hostEngine.tray()[i]->color == guestEngine.tray()[i]->color);
    }

    // 2. Verify piece placement and tray refill
    int placedCount = 0;
    for (int slot = 0; slot < TRAY_SIZE; ++slot) {
        bool placed = false;
        for (int r = 0; r < GRID_SIZE && !placed; ++r) {
            for (int c = 0; c < GRID_SIZE && !placed; ++c) {
                if (hostEngine.canPlace(slot, r, c)) {
                    MoveResult res = hostEngine.placePiece(slot, r, c);
                    assert(res.valid);
                    assert(res.pointsEarned > 0);
                    ++placedCount;
                    placed = true;
                }
            }
        }
    }
    assert(placedCount == 3);
    assert(hostEngine.tray()[0].has_value() && !hostEngine.tray()[0]->used);

    // 3. Verify UDP room discovery packet encode/decode ("Subhan Room")
    const std::string beacon = LanRoomNetwork::encodeDiscoveryBeacon(
        "R98765", "Subhan Room", 1, 4, LAN_GAME_TCP_PORT);
    DiscoveredRoom parsed;
    assert(LanRoomNetwork::decodeDiscoveryBeacon(beacon, "192.168.43.1", 1000, parsed));
    assert(parsed.roomName == "Subhan Room");
    assert(parsed.hostIp == "192.168.43.1");
    assert(parsed.playerCount == 1);
    assert(parsed.maxPlayers == 4);

    std::cout << "All C++20 engine + LAN room discovery tests passed!\n";
    return 0;
}

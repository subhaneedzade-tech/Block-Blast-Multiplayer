#pragma once

#include <array>
#include <cstdint>
#include <optional>
#include <random>
#include <vector>

namespace blockblast {

constexpr int GRID_SIZE = 8;
constexpr int TRAY_SIZE = 3;

enum class ColorId : uint8_t {
    Empty = 0,
    Amber = 1,
    Coral = 2,
    Emerald = 3,
    Sky = 4,
    Violet = 5,
    Teal = 6,
    Rose = 7
};

struct CellOffset {
    int row;
    int col;
};

struct BlockPiece {
    int shapeIndex = 0;
    ColorId color = ColorId::Amber;
    std::vector<CellOffset> cells;
    int rows = 1;
    int cols = 1;
    bool used = false;
};

struct ClearPreview {
    std::vector<int> rows;
    std::vector<int> cols;
};

struct MoveResult {
    bool valid = false;
    int cellsPlaced = 0;
    int linesCleared = 0;
    std::vector<int> clearedRows;
    std::vector<int> clearedCols;
    int pointsEarned = 0;
    int newCombo = 0;
    bool gameOver = false;
};

class BlockBlastEngine {
public:
    explicit BlockBlastEngine(uint32_t seed = std::random_device{}());

    void reset();
    void setBestScore(int best);

    bool canPlace(int trayIndex, int startRow, int startCol) const;
    ClearPreview previewClears(int trayIndex, int startRow, int startCol) const;
    MoveResult placePiece(int trayIndex, int startRow, int startCol);

    bool hasAnyValidMove() const;
    bool isGameOver() const { return gameOver_; }

    int score() const { return score_; }
    int bestScore() const { return bestScore_; }
    int combo() const { return combo_; }
    int totalLinesCleared() const { return totalLinesCleared_; }

    const std::array<std::array<ColorId, GRID_SIZE>, GRID_SIZE>& board() const {
        return board_;
    }

    const std::array<std::optional<BlockPiece>, TRAY_SIZE>& tray() const {
        return tray_;
    }

    static const std::vector<std::vector<CellOffset>>& allShapes();

private:
    std::array<std::array<ColorId, GRID_SIZE>, GRID_SIZE> board_{};
    std::array<std::optional<BlockPiece>, TRAY_SIZE> tray_{};
    int score_ = 0;
    int bestScore_ = 0;
    int combo_ = 0;
    int movesSinceLastClear_ = 0;
    int totalLinesCleared_ = 0;
    bool gameOver_ = false;
    std::mt19937 rng_;

    void refillTray();
    BlockPiece generatePiece(bool preferSmall);
    bool canPlacePieceAnywhere(const BlockPiece& piece) const;
};

} // namespace blockblast

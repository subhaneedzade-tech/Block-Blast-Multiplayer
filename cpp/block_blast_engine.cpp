#include "block_blast_engine.hpp"

#include <algorithm>

namespace blockblast {

const std::vector<std::vector<CellOffset>>& BlockBlastEngine::allShapes() {
    static const std::vector<std::vector<CellOffset>> shapes = {
        // Single & lines
        {{0, 0}},
        {{0, 0}, {0, 1}},
        {{0, 0}, {1, 0}},
        {{0, 0}, {0, 1}, {0, 2}},
        {{0, 0}, {1, 0}, {2, 0}},
        {{0, 0}, {0, 1}, {0, 2}, {0, 3}},
        {{0, 0}, {1, 0}, {2, 0}, {3, 0}},
        {{0, 0}, {0, 1}, {0, 2}, {0, 3}, {0, 4}},
        {{0, 0}, {1, 0}, {2, 0}, {3, 0}, {4, 0}},

        // Squares & rectangles
        {{0, 0}, {0, 1}, {1, 0}, {1, 1}},
        {{0, 0}, {0, 1}, {0, 2}, {1, 0}, {1, 1}, {1, 2}},
        {{0, 0}, {0, 1}, {1, 0}, {1, 1}, {2, 0}, {2, 1}},
        {{0, 0}, {0, 1}, {0, 2}, {1, 0}, {1, 1}, {1, 2}, {2, 0}, {2, 1}, {2, 2}},

        // Small 2x2 corners
        {{0, 0}, {1, 0}, {1, 1}},
        {{0, 1}, {1, 0}, {1, 1}},
        {{0, 0}, {0, 1}, {1, 0}},
        {{0, 0}, {0, 1}, {1, 1}},

        // Large 3x3 L-corners
        {{0, 0}, {1, 0}, {2, 0}, {2, 1}, {2, 2}},
        {{0, 2}, {1, 2}, {2, 0}, {2, 1}, {2, 2}},
        {{0, 0}, {0, 1}, {0, 2}, {1, 0}, {2, 0}},
        {{0, 0}, {0, 1}, {0, 2}, {1, 2}, {2, 2}},

        // 4-cell L and J shapes
        {{0, 0}, {1, 0}, {2, 0}, {2, 1}},
        {{0, 1}, {1, 1}, {2, 0}, {2, 1}},
        {{0, 0}, {0, 1}, {0, 2}, {1, 0}},
        {{0, 0}, {0, 1}, {0, 2}, {1, 2}},

        // T shapes
        {{0, 0}, {0, 1}, {0, 2}, {1, 1}},
        {{0, 1}, {1, 0}, {1, 1}, {1, 2}},
        {{0, 0}, {1, 0}, {2, 0}, {1, 1}},
        {{0, 1}, {1, 0}, {1, 1}, {2, 1}},

        // S & Z shapes
        {{0, 1}, {0, 2}, {1, 0}, {1, 1}},
        {{0, 0}, {0, 1}, {1, 1}, {1, 2}},
        {{0, 0}, {1, 0}, {1, 1}, {2, 1}},
        {{0, 1}, {1, 0}, {1, 1}, {2, 0}},
    };
    return shapes;
}

BlockBlastEngine::BlockBlastEngine(uint32_t seed) : rng_(seed) {
    reset();
}

void BlockBlastEngine::reset() {
    for (auto& row : board_) {
        row.fill(ColorId::Empty);
    }
    score_ = 0;
    combo_ = 0;
    movesSinceLastClear_ = 0;
    totalLinesCleared_ = 0;
    gameOver_ = false;
    refillTray();
}

void BlockBlastEngine::setBestScore(int best) {
    if (best > bestScore_) {
        bestScore_ = best;
    }
}

BlockPiece BlockBlastEngine::generatePiece(bool preferSmall) {
    const auto& shapes = allShapes();
    std::vector<int> candidates;
    for (int i = 0; i < static_cast<int>(shapes.size()); ++i) {
        if (!preferSmall || shapes[i].size() <= 4) {
            candidates.push_back(i);
        }
    }

    std::uniform_int_distribution<int> shapeDist(0, static_cast<int>(candidates.size()) - 1);
    std::uniform_int_distribution<int> colorDist(1, 7);

    int idx = candidates[shapeDist(rng_)];
    const auto& cells = shapes[idx];

    int maxR = 0;
    int maxC = 0;
    for (const auto& cell : cells) {
        maxR = std::max(maxR, cell.row);
        maxC = std::max(maxC, cell.col);
    }

    BlockPiece piece;
    piece.shapeIndex = idx;
    piece.color = static_cast<ColorId>(colorDist(rng_));
    piece.cells = cells;
    piece.rows = maxR + 1;
    piece.cols = maxC + 1;
    piece.used = false;
    return piece;
}

void BlockBlastEngine::refillTray() {
    int filledCells = 0;
    for (const auto& row : board_) {
        for (ColorId c : row) {
            if (c != ColorId::Empty) {
                ++filledCells;
            }
        }
    }

    const bool boardCrowded = filledCells > (GRID_SIZE * GRID_SIZE) / 2;

    for (int i = 0; i < TRAY_SIZE; ++i) {
        tray_[i] = generatePiece(boardCrowded && i == 0);
    }

    // Ensure at least one generated piece can fit if the board still has space
    if (!hasAnyValidMove()) {
        for (int attempt = 0; attempt < 16; ++attempt) {
            BlockPiece candidate = generatePiece(true);
            if (canPlacePieceAnywhere(candidate)) {
                tray_[0] = candidate;
                break;
            }
        }
    }

    gameOver_ = !hasAnyValidMove();
}

bool BlockBlastEngine::canPlace(int trayIndex, int startRow, int startCol) const {
    if (trayIndex < 0 || trayIndex >= TRAY_SIZE) {
        return false;
    }
    const auto& slot = tray_[trayIndex];
    if (!slot.has_value() || slot->used) {
        return false;
    }

    for (const auto& offset : slot->cells) {
        const int r = startRow + offset.row;
        const int c = startCol + offset.col;
        if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) {
            return false;
        }
        if (board_[r][c] != ColorId::Empty) {
            return false;
        }
    }
    return true;
}

ClearPreview BlockBlastEngine::previewClears(int trayIndex, int startRow, int startCol) const {
    ClearPreview preview;
    if (!canPlace(trayIndex, startRow, startCol)) {
        return preview;
    }

    auto simulated = board_;
    const auto& piece = *tray_[trayIndex];
    for (const auto& offset : piece.cells) {
        simulated[startRow + offset.row][startCol + offset.col] = piece.color;
    }

    for (int r = 0; r < GRID_SIZE; ++r) {
        bool full = true;
        for (int c = 0; c < GRID_SIZE; ++c) {
            if (simulated[r][c] == ColorId::Empty) {
                full = false;
                break;
            }
        }
        if (full) {
            preview.rows.push_back(r);
        }
    }

    for (int c = 0; c < GRID_SIZE; ++c) {
        bool full = true;
        for (int r = 0; r < GRID_SIZE; ++r) {
            if (simulated[r][c] == ColorId::Empty) {
                full = false;
                break;
            }
        }
        if (full) {
            preview.cols.push_back(c);
        }
    }

    return preview;
}

MoveResult BlockBlastEngine::placePiece(int trayIndex, int startRow, int startCol) {
    MoveResult result;
    if (gameOver_ || !canPlace(trayIndex, startRow, startCol)) {
        return result;
    }

    auto& piece = *tray_[trayIndex];
    for (const auto& offset : piece.cells) {
        board_[startRow + offset.row][startCol + offset.col] = piece.color;
    }
    piece.used = true;

    result.valid = true;
    result.cellsPlaced = static_cast<int>(piece.cells.size());

    // Detect full rows and columns simultaneously
    for (int r = 0; r < GRID_SIZE; ++r) {
        bool full = true;
        for (int c = 0; c < GRID_SIZE; ++c) {
            if (board_[r][c] == ColorId::Empty) {
                full = false;
                break;
            }
        }
        if (full) {
            result.clearedRows.push_back(r);
        }
    }

    for (int c = 0; c < GRID_SIZE; ++c) {
        bool full = true;
        for (int r = 0; r < GRID_SIZE; ++r) {
            if (board_[r][c] == ColorId::Empty) {
                full = false;
                break;
            }
        }
        if (full) {
            result.clearedCols.push_back(c);
        }
    }

    for (int r : result.clearedRows) {
        for (int c = 0; c < GRID_SIZE; ++c) {
            board_[r][c] = ColorId::Empty;
        }
    }
    for (int c : result.clearedCols) {
        for (int r = 0; r < GRID_SIZE; ++r) {
            board_[r][c] = ColorId::Empty;
        }
    }

    result.linesCleared = static_cast<int>(result.clearedRows.size() + result.clearedCols.size());
    totalLinesCleared_ += result.linesCleared;

    // Classic Block Blast scoring: placement points + line clear bonus + combo multiplier
    int points = result.cellsPlaced;
    if (result.linesCleared > 0) {
        ++combo_;
        movesSinceLastClear_ = 0;
        const int lineBonus = 10 * result.linesCleared * result.linesCleared;
        points += lineBonus * combo_;
    } else {
        ++movesSinceLastClear_;
        if (movesSinceLastClear_ >= 3) {
            combo_ = 0;
        }
    }

    score_ += points;
    if (score_ > bestScore_) {
        bestScore_ = score_;
    }

    result.pointsEarned = points;
    result.newCombo = combo_;

    bool allUsed = true;
    for (const auto& slot : tray_) {
        if (slot.has_value() && !slot->used) {
            allUsed = false;
            break;
        }
    }

    if (allUsed) {
        refillTray();
    } else {
        gameOver_ = !hasAnyValidMove();
    }

    result.gameOver = gameOver_;
    return result;
}

bool BlockBlastEngine::canPlacePieceAnywhere(const BlockPiece& piece) const {
    for (int r = 0; r <= GRID_SIZE - piece.rows; ++r) {
        for (int c = 0; c <= GRID_SIZE - piece.cols; ++c) {
            bool fits = true;
            for (const auto& offset : piece.cells) {
                if (board_[r + offset.row][c + offset.col] != ColorId::Empty) {
                    fits = false;
                    break;
                }
            }
            if (fits) {
                return true;
            }
        }
    }
    return false;
}

bool BlockBlastEngine::hasAnyValidMove() const {
    for (int i = 0; i < TRAY_SIZE; ++i) {
        if (tray_[i].has_value() && !tray_[i]->used) {
            if (canPlacePieceAnywhere(*tray_[i])) {
                return true;
            }
        }
    }
    return false;
}

} // namespace blockblast

#include "block_blast_engine.hpp"

#include <SDL2/SDL.h>
#include <algorithm>
#include <cmath>
#include <string>

#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#endif

using namespace blockblast;

namespace {

// Portrait logical canvas (9:16 aspect ratio) for mobile vertical play & desktop window
constexpr int LOGICAL_W = 450;
constexpr int LOGICAL_H = 800;

constexpr int BOARD_PADDING = 21;
constexpr int BOARD_SIZE_PX = LOGICAL_W - BOARD_PADDING * 2; // 408px
constexpr int CELL_GAP = 4;
constexpr int CELL_SIZE = (BOARD_SIZE_PX - CELL_GAP * (GRID_SIZE + 1)) / GRID_SIZE; // 46px
constexpr int BOARD_ORIGIN_X = BOARD_PADDING;
constexpr int BOARD_ORIGIN_Y = 148;
constexpr int TRAY_ORIGIN_Y = 602;
constexpr float TOUCH_LIFT_OFFSET_Y = 76.0f; // Lifts block above finger on touchscreens

struct RGBA {
    Uint8 r, g, b, a;
};

RGBA colorForId(ColorId id) {
    switch (id) {
        case ColorId::Amber:   return {245, 158, 11, 255};
        case ColorId::Coral:   return {239, 68, 68, 255};
        case ColorId::Emerald: return {16, 185, 129, 255};
        case ColorId::Sky:     return {59, 130, 246, 255};
        case ColorId::Violet:  return {139, 92, 246, 255};
        case ColorId::Teal:    return {20, 184, 166, 255};
        case ColorId::Rose:    return {244, 63, 94, 255};
        case ColorId::Empty:
        default:               return {22, 30, 46, 255};
    }
}

void drawBeveledTile(SDL_Renderer* renderer, int x, int y, int size, ColorId color, Uint8 alpha = 255) {
    RGBA base = colorForId(color);
    SDL_SetRenderDrawBlendMode(renderer, SDL_BLENDMODE_BLEND);

    SDL_Rect rect{x, y, size, size};
    SDL_SetRenderDrawColor(renderer, base.r, base.g, base.b, alpha);
    SDL_RenderFillRect(renderer, &rect);

    // Top-left bevel highlight
    SDL_SetRenderDrawColor(renderer,
                           static_cast<Uint8>(std::min(255, base.r + 35)),
                           static_cast<Uint8>(std::min(255, base.g + 35)),
                           static_cast<Uint8>(std::min(255, base.b + 35)),
                           alpha);
    SDL_Rect topEdge{x, y, size, 3};
    SDL_Rect leftEdge{x, y, 3, size};
    SDL_RenderFillRect(renderer, &topEdge);
    SDL_RenderFillRect(renderer, &leftEdge);

    // Bottom-right bevel shadow
    SDL_SetRenderDrawColor(renderer,
                           static_cast<Uint8>(std::max(0, base.r - 45)),
                           static_cast<Uint8>(std::max(0, base.g - 45)),
                           static_cast<Uint8>(std::max(0, base.b - 45)),
                           alpha);
    SDL_Rect bottomEdge{x, y + size - 3, size, 3};
    SDL_Rect rightEdge{x + size - 3, y, 3, size};
    SDL_RenderFillRect(renderer, &bottomEdge);
    SDL_RenderFillRect(renderer, &rightEdge);
}

// Minimal 5x7 bitmap digits for crisp dependency-free HUD rendering in SDL2
void drawDigit(SDL_Renderer* renderer, int digit, int x, int y, int scale, RGBA col) {
    static const uint8_t FONT[10][7] = {
        {0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110}, // 0
        {0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110}, // 1
        {0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111}, // 2
        {0b11110, 0b00001, 0b00001, 0b01110, 0b00001, 0b00001, 0b11110}, // 3
        {0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010}, // 4
        {0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110}, // 5
        {0b01110, 0b10000, 0b11110, 0b10001, 0b10001, 0b10001, 0b01110}, // 6
        {0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000}, // 7
        {0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110}, // 8
        {0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100}  // 9
    };
    if (digit < 0 || digit > 9) return;
    SDL_SetRenderDrawColor(renderer, col.r, col.g, col.b, col.a);
    for (int r = 0; r < 7; ++r) {
        for (int c = 0; c < 5; ++c) {
            if (FONT[digit][r] & (1 << (4 - c))) {
                SDL_Rect px{x + c * scale, y + r * scale, scale, scale};
                SDL_RenderFillRect(renderer, &px);
            }
        }
    }
}

void drawNumber(SDL_Renderer* renderer, int number, int centerX, int y, int scale, RGBA col) {
    std::string s = std::to_string(std::max(0, number));
    int totalW = static_cast<int>(s.size()) * (6 * scale) - scale;
    int startX = centerX - totalW / 2;
    for (size_t i = 0; i < s.size(); ++i) {
        drawDigit(renderer, s[i] - '0', startX + static_cast<int>(i) * 6 * scale, y, scale, col);
    }
}

struct AppState {
    SDL_Window* window = nullptr;
    SDL_Renderer* renderer = nullptr;
    BlockBlastEngine engine;
    bool running = true;

    // Pointer / Touch drag state
    int draggingSlot = -1;
    bool isTouchDrag = false;
    float pointerX = 0.0f;
    float pointerY = 0.0f;
    int hoverRow = -1;
    int hoverCol = -1;
    bool hoverValid = false;
};

void updateHoverCell(AppState& app) {
    if (app.draggingSlot < 0) {
        app.hoverRow = -1;
        app.hoverCol = -1;
        app.hoverValid = false;
        return;
    }

    const auto& pieceOpt = app.engine.tray()[app.draggingSlot];
    if (!pieceOpt.has_value() || pieceOpt->used) {
        app.hoverValid = false;
        return;
    }

    float effectiveY = app.pointerY - (app.isTouchDrag ? TOUCH_LIFT_OFFSET_Y : 0.0f);
    float pieceW = pieceOpt->cols * (CELL_SIZE + CELL_GAP) - CELL_GAP;
    float pieceH = pieceOpt->rows * (CELL_SIZE + CELL_GAP) - CELL_GAP;

    float topLeftX = app.pointerX - pieceW * 0.5f;
    float topLeftY = effectiveY - pieceH * 0.5f;

    int col = static_cast<int>(std::round((topLeftX - (BOARD_ORIGIN_X + CELL_GAP)) / (CELL_SIZE + CELL_GAP)));
    int row = static_cast<int>(std::round((topLeftY - (BOARD_ORIGIN_Y + CELL_GAP)) / (CELL_SIZE + CELL_GAP)));

    app.hoverRow = row;
    app.hoverCol = col;
    app.hoverValid = app.engine.canPlace(app.draggingSlot, row, col);
}

void handlePointerDown(AppState& app, float x, float y, bool isTouch) {
    if (app.engine.isGameOver()) {
        // Tap bottom half to restart
        if (y > BOARD_ORIGIN_Y + BOARD_SIZE_PX * 0.5f) {
            app.engine.reset();
        }
        return;
    }

    // Restart button hitbox (top right)
    if (x >= LOGICAL_W - 64 && x <= LOGICAL_W - 20 && y >= 24 && y <= 68) {
        app.engine.reset();
        return;
    }

    if (y >= TRAY_ORIGIN_Y - 12 && y <= LOGICAL_H - 16) {
        int slotW = (LOGICAL_W - BOARD_PADDING * 2) / TRAY_SIZE;
        int slot = static_cast<int>((x - BOARD_PADDING) / slotW);
        if (slot >= 0 && slot < TRAY_SIZE) {
            const auto& tray = app.engine.tray();
            if (tray[slot].has_value() && !tray[slot]->used) {
                app.draggingSlot = slot;
                app.isTouchDrag = isTouch;
                app.pointerX = x;
                app.pointerY = y;
                updateHoverCell(app);
            }
        }
    }
}

void handlePointerMove(AppState& app, float x, float y) {
    if (app.draggingSlot >= 0) {
        app.pointerX = x;
        app.pointerY = y;
        updateHoverCell(app);
    }
}

void handlePointerUp(AppState& app) {
    if (app.draggingSlot >= 0) {
        if (app.hoverValid) {
            app.engine.placePiece(app.draggingSlot, app.hoverRow, app.hoverCol);
        }
        app.draggingSlot = -1;
        app.hoverRow = -1;
        app.hoverCol = -1;
        app.hoverValid = false;
    }
}

void mainLoopTick(void* userdata) {
    auto* app = static_cast<AppState*>(userdata);

    SDL_Event ev;
    while (SDL_PollEvent(&ev)) {
        switch (ev.type) {
            case SDL_QUIT:
                app->running = false;
                break;
            case SDL_KEYDOWN:
                if (ev.key.keysym.sym == SDLK_r) {
                    app->engine.reset();
                } else if (ev.key.keysym.sym == SDLK_ESCAPE) {
                    app->running = false;
                }
                break;
            case SDL_MOUSEBUTTONDOWN:
                if (ev.button.button == SDL_BUTTON_LEFT) {
                    handlePointerDown(*app, static_cast<float>(ev.button.x), static_cast<float>(ev.button.y), false);
                }
                break;
            case SDL_MOUSEMOTION:
                handlePointerMove(*app, static_cast<float>(ev.motion.x), static_cast<float>(ev.motion.y));
                break;
            case SDL_MOUSEBUTTONUP:
                if (ev.button.button == SDL_BUTTON_LEFT) {
                    handlePointerUp(*app);
                }
                break;
            case SDL_FINGERDOWN: {
                int w = 0, h = 0;
                SDL_GetRendererOutputSize(app->renderer, &w, &h);
                float lx = ev.tfinger.x * LOGICAL_W;
                float ly = ev.tfinger.y * LOGICAL_H;
                handlePointerDown(*app, lx, ly, true);
                break;
            }
            case SDL_FINGERMOTION: {
                float lx = ev.tfinger.x * LOGICAL_W;
                float ly = ev.tfinger.y * LOGICAL_H;
                handlePointerMove(*app, lx, ly);
                break;
            }
            case SDL_FINGERUP:
                handlePointerUp(*app);
                break;
            default:
                break;
        }
    }

    SDL_Renderer* r = app->renderer;

    // 1. Background (60% neutral deep slate)
    SDL_SetRenderDrawColor(r, 13, 19, 33, 255);
    SDL_RenderClear(r);

    // 2. Top Score Header
    SDL_Rect scoreCard{BOARD_PADDING, 24, 170, 88};
    SDL_SetRenderDrawColor(r, 26, 34, 52, 255);
    SDL_RenderFillRect(r, &scoreCard);
    drawNumber(r, app->engine.score(), BOARD_PADDING + 85, 48, 5, {248, 250, 252, 255});

    SDL_Rect bestCard{BOARD_PADDING + 182, 24, 150, 88};
    SDL_SetRenderDrawColor(r, 26, 34, 52, 255);
    SDL_RenderFillRect(r, &bestCard);
    drawNumber(r, app->engine.bestScore(), BOARD_PADDING + 257, 48, 5, {245, 158, 11, 255});

    // Restart button box
    SDL_Rect restartBtn{LOGICAL_W - 64, 24, 44, 44};
    SDL_SetRenderDrawColor(r, 38, 49, 72, 255);
    SDL_RenderFillRect(r, &restartBtn);

    // 3. 8x8 Board Container
    SDL_Rect boardBg{BOARD_ORIGIN_X, BOARD_ORIGIN_Y, BOARD_SIZE_PX, BOARD_SIZE_PX};
    SDL_SetRenderDrawColor(r, 26, 34, 52, 255);
    SDL_RenderFillRect(r, &boardBg);

    ClearPreview preview;
    if (app->draggingSlot >= 0 && app->hoverValid) {
        preview = app->engine.previewClears(app->draggingSlot, app->hoverRow, app->hoverCol);
    }

    const auto& board = app->engine.board();
    for (int row = 0; row < GRID_SIZE; ++row) {
        for (int col = 0; col < GRID_SIZE; ++col) {
            int cx = BOARD_ORIGIN_X + CELL_GAP + col * (CELL_SIZE + CELL_GAP);
            int cy = BOARD_ORIGIN_Y + CELL_GAP + row * (CELL_SIZE + CELL_GAP);

            if (board[row][col] != ColorId::Empty) {
                bool willClear =
                    std::find(preview.rows.begin(), preview.rows.end(), row) != preview.rows.end() ||
                    std::find(preview.cols.begin(), preview.cols.end(), col) != preview.cols.end();
                drawBeveledTile(r, cx, cy, CELL_SIZE, board[row][col], willClear ? 160 : 255);
            } else {
                SDL_Rect emptyCell{cx, cy, CELL_SIZE, CELL_SIZE};
                SDL_SetRenderDrawColor(r, 17, 24, 39, 255);
                SDL_RenderFillRect(r, &emptyCell);
            }
        }
    }

    // Ghost placement preview on board
    if (app->draggingSlot >= 0 && app->hoverValid) {
        const auto& piece = *app->engine.tray()[app->draggingSlot];
        for (const auto& off : piece.cells) {
            int rr = app->hoverRow + off.row;
            int cc = app->hoverCol + off.col;
            int cx = BOARD_ORIGIN_X + CELL_GAP + cc * (CELL_SIZE + CELL_GAP);
            int cy = BOARD_ORIGIN_Y + CELL_GAP + rr * (CELL_SIZE + CELL_GAP);
            drawBeveledTile(r, cx, cy, CELL_SIZE, piece.color, 135);
        }
    }

    // 4. Bottom 3-Slot Piece Tray (Thumb Zone)
    const int trayW = (LOGICAL_W - BOARD_PADDING * 2) / TRAY_SIZE;
    const int miniSize = 22;
    const int miniGap = 2;

    for (int i = 0; i < TRAY_SIZE; ++i) {
        const auto& slot = app->engine.tray()[i];
        if (!slot.has_value() || slot->used || i == app->draggingSlot) {
            continue;
        }
        int centerX = BOARD_PADDING + i * trayW + trayW / 2;
        int centerY = TRAY_ORIGIN_Y + 75;
        int totalW = slot->cols * (miniSize + miniGap) - miniGap;
        int totalH = slot->rows * (miniSize + miniGap) - miniGap;
        int startX = centerX - totalW / 2;
        int startY = centerY - totalH / 2;

        for (const auto& off : slot->cells) {
            drawBeveledTile(r,
                            startX + off.col * (miniSize + miniGap),
                            startY + off.row * (miniSize + miniGap),
                            miniSize,
                            slot->color);
        }
    }

    // 5. Floating Dragged Piece
    if (app->draggingSlot >= 0) {
        const auto& piece = *app->engine.tray()[app->draggingSlot];
        float effectiveY = app->pointerY - (app->isTouchDrag ? TOUCH_LIFT_OFFSET_Y : 0.0f);
        float totalW = piece.cols * (CELL_SIZE + CELL_GAP) - CELL_GAP;
        float totalH = piece.rows * (CELL_SIZE + CELL_GAP) - CELL_GAP;
        int startX = static_cast<int>(app->pointerX - totalW * 0.5f);
        int startY = static_cast<int>(effectiveY - totalH * 0.5f);

        for (const auto& off : piece.cells) {
            drawBeveledTile(r,
                            startX + off.col * (CELL_SIZE + CELL_GAP),
                            startY + off.row * (CELL_SIZE + CELL_GAP),
                            CELL_SIZE,
                            piece.color,
                            235);
        }
    }

    // 6. Game Over Overlay
    if (app->engine.isGameOver()) {
        SDL_SetRenderDrawBlendMode(r, SDL_BLENDMODE_BLEND);
        SDL_SetRenderDrawColor(r, 10, 14, 24, 210);
        SDL_Rect overlay{0, 0, LOGICAL_W, LOGICAL_H};
        SDL_RenderFillRect(r, &overlay);

        SDL_Rect card{45, 290, 360, 210};
        SDL_SetRenderDrawColor(r, 26, 34, 52, 255);
        SDL_RenderFillRect(r, &card);

        drawNumber(r, app->engine.score(), LOGICAL_W / 2, 340, 6, {245, 158, 11, 255});

        SDL_Rect playAgain{95, 420, 260, 52};
        SDL_SetRenderDrawColor(r, 16, 185, 129, 255);
        SDL_RenderFillRect(r, &playAgain);
    }

    SDL_RenderPresent(r);
}

} // namespace

int main(int /*argc*/, char* /*argv*/[]) {
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS) != 0) {
        return 1;
    }

    // Lock mobile orientation to Portrait when supported (Android / iOS)
    SDL_SetHint(SDL_HINT_ORIENTATIONS, "Portrait");

    AppState app;
    app.window = SDL_CreateWindow(
        "Block Blast C++",
        SDL_WINDOWPOS_CENTERED,
        SDL_WINDOWPOS_CENTERED,
        LOGICAL_W,
        LOGICAL_H,
        SDL_WINDOW_SHOWN | SDL_WINDOW_RESIZABLE | SDL_WINDOW_ALLOW_HIGHDPI
    );

    if (!app.window) {
        SDL_Quit();
        return 1;
    }

    app.renderer = SDL_CreateRenderer(
        app.window, -1, SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC
    );
    if (!app.renderer) {
        SDL_DestroyWindow(app.window);
        SDL_Quit();
        return 1;
    }

    SDL_RenderSetLogicalSize(app.renderer, LOGICAL_W, LOGICAL_H);

#ifdef __EMSCRIPTEN__
    emscripten_set_main_loop_arg(mainLoopTick, &app, 0, 1);
#else
    while (app.running) {
        mainLoopTick(&app);
        SDL_Delay(16);
    }
#endif

    SDL_DestroyRenderer(app.renderer);
    SDL_DestroyWindow(app.window);
    SDL_Quit();
    return 0;
}

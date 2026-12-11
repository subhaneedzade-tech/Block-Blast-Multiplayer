export type MoreGameAvatarId =
  | '2048'
  | 'chess'
  | 'ttt'
  | 'c4'
  | 'checkers'
  | 'minecraft'
  | 'rocket'
  | 'memory'
  | 'color';

interface MoreGameAvatarProps {
  game: MoreGameAvatarId;
}

export function MoreGameAvatar({ game }: MoreGameAvatarProps) {
  return (
    <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#131C33] border-2 border-[#131C33] shadow-[0_3px_0_#131C33,0_0_12px_rgba(6,214,250,0.28)] shrink-0 flex items-center justify-center">
      <svg
        viewBox="0 0 64 64"
        className="w-full h-full transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
        fill="none"
        aria-hidden="true"
      >
        {/* Shared Pop-Art Ink-Navy Board Base */}
        <rect width="64" height="64" rx="14" fill="#131C33" />
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="11"
          fill="#1B2747"
          stroke="#06D6FA"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />

        {game === '2048' && (
          <g>
            {/* Top-left Cyan Tile "2" */}
            <rect x="8" y="8" width="22" height="22" rx="6" fill="#06D6FA" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M11 12 H27" stroke="#8CF0FF" strokeWidth="2.5" strokeLinecap="round" />
            <text x="19" y="23.5" textAnchor="middle" fill="#131C33" fontSize="13" fontWeight="900" fontFamily="Outfit, sans-serif">2</text>

            {/* Top-right Mint Tile "4" */}
            <rect x="34" y="8" width="22" height="22" rx="6" fill="#34D366" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M37 12 H53" stroke="#8CEFA9" strokeWidth="2.5" strokeLinecap="round" />
            <text x="45" y="23.5" textAnchor="middle" fill="#131C33" fontSize="13" fontWeight="900" fontFamily="Outfit, sans-serif">4</text>

            {/* Bottom-left Coral Tile "8" */}
            <rect x="8" y="34" width="22" height="22" rx="6" fill="#FF5A4E" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M11 38 H27" stroke="#FF9A92" strokeWidth="2.5" strokeLinecap="round" />
            <text x="19" y="49.5" textAnchor="middle" fill="#FFFDF5" fontSize="13" fontWeight="900" fontFamily="Outfit, sans-serif">8</text>

            {/* Bottom-right Sunny Gold Hero Tile "64" */}
            <rect x="34" y="34" width="22" height="22" rx="6" fill="#FFD22E" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M37 38 H53" stroke="#FFF099" strokeWidth="2.5" strokeLinecap="round" />
            <text x="45" y="49" textAnchor="middle" fill="#131C33" fontSize="11.5" fontWeight="900" fontFamily="Outfit, sans-serif">64</text>
          </g>
        )}

        {game === 'chess' && (
          <g>
            {/* 2x2 Checkered Block-Blast Board Base */}
            <rect x="8" y="8" width="24" height="24" rx="5" fill="#EFF4FA" stroke="#0B1120" strokeWidth="1.8" />
            <rect x="32" y="8" width="24" height="24" rx="5" fill="#2563EB" stroke="#0B1120" strokeWidth="1.8" />
            <rect x="8" y="32" width="24" height="24" rx="5" fill="#2563EB" stroke="#0B1120" strokeWidth="1.8" />
            <rect x="32" y="32" width="24" height="24" rx="5" fill="#EFF4FA" stroke="#0B1120" strokeWidth="1.8" />

            {/* Playful Pop-Art Golden King Crown */}
            <path
              d="M15 44 L13 24 L23 31 L32 16 L41 31 L51 24 L49 44 Z"
              fill="#FFD22E"
              stroke="#131C33"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <rect x="14" y="44" width="36" height="7" rx="3.5" fill="#FF8E2B" stroke="#131C33" strokeWidth="2.4" />
            <circle cx="13" cy="22" r="3.2" fill="#06D6FA" stroke="#131C33" strokeWidth="2" />
            <circle cx="32" cy="14" r="3.6" fill="#FF5A4E" stroke="#131C33" strokeWidth="2" />
            <circle cx="51" cy="22" r="3.2" fill="#34D366" stroke="#131C33" strokeWidth="2" />
          </g>
        )}

        {game === 'ttt' && (
          <g>
            {/* 3x3 Block-Blast Mini Tiles */}
            <rect x="8" y="8" width="14" height="14" rx="4" fill="#06D6FA" stroke="#0B1120" strokeWidth="2" />
            <path d="M11.5 11.5 L18.5 18.5 M18.5 11.5 L11.5 18.5" stroke="#131C33" strokeWidth="2.8" strokeLinecap="round" />

            <rect x="25" y="8" width="14" height="14" rx="4" fill="#253560" />
            <rect x="42" y="8" width="14" height="14" rx="4" fill="#FF5A4E" stroke="#0B1120" strokeWidth="2" />
            <circle cx="49" cy="15" r="4.2" stroke="#FFFDF5" strokeWidth="2.5" />

            <rect x="8" y="25" width="14" height="14" rx="4" fill="#253560" />
            <rect x="25" y="25" width="14" height="14" rx="4" fill="#06D6FA" stroke="#0B1120" strokeWidth="2" />
            <path d="M28.5 28.5 L35.5 35.5 M35.5 28.5 L28.5 35.5" stroke="#131C33" strokeWidth="2.8" strokeLinecap="round" />
            <rect x="42" y="25" width="14" height="14" rx="4" fill="#253560" />

            <rect x="8" y="42" width="14" height="14" rx="4" fill="#FFD22E" stroke="#0B1120" strokeWidth="2" />
            <circle cx="15" cy="49" r="4.2" stroke="#131C33" strokeWidth="2.5" />
            <rect x="25" y="42" width="14" height="14" rx="4" fill="#253560" />
            <rect x="42" y="42" width="14" height="14" rx="4" fill="#06D6FA" stroke="#0B1120" strokeWidth="2" />
            <path d="M45.5 45.5 L52.5 52.5 M52.5 45.5 L45.5 52.5" stroke="#131C33" strokeWidth="2.8" strokeLinecap="round" />

            {/* Diagonal Win Line */}
            <path d="M10 10 L54 54" stroke="#FFD22E" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.85" />
          </g>
        )}

        {game === 'c4' && (
          <g>
            {/* Bright Cobalt Block-Blast Rack */}
            <rect x="8" y="10" width="48" height="44" rx="8" fill="#2563EB" stroke="#0B1120" strokeWidth="2.4" />
            {/* 3x3 Disc Slots */}
            <circle cx="18" cy="20" r="5.5" fill="#131C33" />
            <circle cx="32" cy="20" r="5.5" fill="#FFD22E" stroke="#131C33" strokeWidth="1.8" />
            <circle cx="46" cy="20" r="5.5" fill="#FF5A4E" stroke="#131C33" strokeWidth="1.8" />

            <circle cx="18" cy="32" r="5.5" fill="#FF5A4E" stroke="#131C33" strokeWidth="1.8" />
            <circle cx="32" cy="32" r="5.5" fill="#FF5A4E" stroke="#131C33" strokeWidth="1.8" />
            <circle cx="46" cy="32" r="5.5" fill="#FFD22E" stroke="#131C33" strokeWidth="1.8" />

            <circle cx="18" cy="44" r="5.5" fill="#FFD22E" stroke="#131C33" strokeWidth="1.8" />
            <circle cx="32" cy="44" r="5.5" fill="#FFD22E" stroke="#131C33" strokeWidth="1.8" />
            <circle cx="46" cy="44" r="5.5" fill="#FF5A4E" stroke="#131C33" strokeWidth="1.8" />

            {/* Glossy highlights */}
            <circle cx="30.5" cy="18.5" r="1.4" fill="#FFFDF5" />
            <circle cx="30.5" cy="30.5" r="1.4" fill="#FFFDF5" />
            <circle cx="44.5" cy="18.5" r="1.4" fill="#FFFDF5" />
          </g>
        )}

        {game === 'checkers' && (
          <g>
            {/* 2x2 Vibrant Checkered Blocks */}
            <rect x="8" y="8" width="24" height="24" rx="5" fill="#FFFDF5" stroke="#0B1120" strokeWidth="1.8" />
            <rect x="32" y="8" width="24" height="24" rx="5" fill="#1D2E54" stroke="#0B1120" strokeWidth="1.8" />
            <rect x="8" y="32" width="24" height="24" rx="5" fill="#1D2E54" stroke="#0B1120" strokeWidth="1.8" />
            <rect x="32" y="32" width="24" height="24" rx="5" fill="#FFFDF5" stroke="#0B1120" strokeWidth="1.8" />

            {/* Top-Right Coral Checker */}
            <circle cx="44" cy="20" r="8.5" fill="#FF5A4E" stroke="#0B1120" strokeWidth="2.2" />
            <circle cx="44" cy="20" r="4.5" stroke="#FF9A92" strokeWidth="1.8" />

            {/* Bottom-Left Stacked Sunny Crown King Checker */}
            <ellipse cx="20" cy="46.5" rx="9" ry="7.5" fill="#D9A300" stroke="#0B1120" strokeWidth="2.2" />
            <circle cx="20" cy="42.5" r="8.8" fill="#FFD22E" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M16 44.5 L15.5 39.5 L18 41.5 L20 38.5 L22 41.5 L24.5 39.5 L24 44.5 Z" fill="#131C33" />
          </g>
        )}

        {game === 'minecraft' && (
          <g>
            {/* Isometric Minecraft Grass Block */}
            <polygon
              points="32,10 52,21 32,32 12,21"
              fill="#5EB846"
              stroke="#0B1120"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon
              points="12,21 32,32 32,54 12,43"
              fill="#8B5A3C"
              stroke="#0B1120"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon
              points="32,32 52,21 52,43 32,54"
              fill="#6E462C"
              stroke="#0B1120"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Grass overhang edge */}
            <polygon
              points="12,21 32,32 32,39 27,36 23,38 18,34 12,30"
              fill="#479434"
            />
            <polygon
              points="32,32 52,21 52,29 46,33 41,31 37,37 32,39"
              fill="#3D822C"
            />
            {/* Sparkling Diamond Ore Flecks */}
            <rect x="20" y="18" width="4" height="3" rx="0.5" fill="#8CF0FF" />
            <rect x="38" y="39" width="4.5" height="4.5" rx="0.8" fill="#06D6FA" stroke="#0B1120" strokeWidth="1" />
            <rect x="18" y="38" width="4" height="4" rx="0.8" fill="#FFD22E" stroke="#0B1120" strokeWidth="1" />
          </g>
        )}

        {game === 'rocket' && (
          <g>
            {/* Pitch Midfield Line & Circle */}
            <path d="M32 6 V58" stroke="#2A4382" strokeWidth="2.5" strokeDasharray="4 3" />
            <circle cx="32" cy="32" r="11" stroke="#2A4382" strokeWidth="2.5" />

            {/* Boost Exhaust Flame */}
            <path
              d="M9 36 L17 31 L18 40 Z"
              fill="#FF5A4E"
              stroke="#0B1120"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M12 35.5 L17.5 33 L18 38 Z" fill="#FFD22E" />

            {/* Pop-Art Cyan Rocket Car */}
            <g transform="rotate(-18 26 35)">
              <rect x="15" y="25" width="22" height="15" rx="6" fill="#06D6FA" stroke="#0B1120" strokeWidth="2.4" />
              <rect x="18" y="27.5" width="12" height="3.5" rx="1.8" fill="#8CF0FF" />
              <rect x="26" y="28" width="7" height="9" rx="2.5" fill="#131C33" />
              <rect x="12" y="24.5" width="4.5" height="16" rx="2" fill="#0284C7" stroke="#0B1120" strokeWidth="2" />
            </g>

            {/* Arcade Soccer Ball */}
            <circle cx="46" cy="24" r="9.5" fill="#FFFDF5" stroke="#0B1120" strokeWidth="2.4" />
            <polygon points="46,19.5 49.8,22.2 48.3,26.8 43.7,26.8 42.2,22.2" fill="#131C33" />
            <circle cx="43" cy="19.5" r="1.5" fill="#FFFFFF" />
          </g>
        )}

        {game === 'memory' && (
          <g>
            {/* Back Card (Navy + Gold Diamond) */}
            <g transform="rotate(-10 25 32)">
              <rect x="11" y="13" width="26" height="36" rx="6" fill="#2563EB" stroke="#0B1120" strokeWidth="2.2" />
              <polygon points="24,23 30,31 24,39 18,31" fill="#FFD22E" stroke="#131C33" strokeWidth="1.8" />
            </g>
            {/* Front Flip Card (Cream + Cyan/Mint Star Block) */}
            <g transform="rotate(8 41 33)">
              <rect x="27" y="14" width="26" height="36" rx="6" fill="#FFFDF5" stroke="#0B1120" strokeWidth="2.2" />
              <rect x="33" y="21" width="14" height="14" rx="4" fill="#34D366" stroke="#131C33" strokeWidth="2" />
              <circle cx="40" cy="28" r="3.2" fill="#FFD22E" />
              <rect x="34" y="39" width="12" height="4" rx="2" fill="#06D6FA" />
            </g>
          </g>
        )}

        {game === 'color' && (
          <g>
            {/* 4 Glossy Rainbow Block-Blast Cubes */}
            <rect x="10" y="10" width="20" height="20" rx="6" fill="#FF5A4E" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M13.5 14 H25" stroke="#FF9A92" strokeWidth="2.2" strokeLinecap="round" />

            <rect x="34" y="10" width="20" height="20" rx="6" fill="#FFD22E" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M37.5 14 H49" stroke="#FFF099" strokeWidth="2.2" strokeLinecap="round" />

            <rect x="10" y="34" width="20" height="20" rx="6" fill="#A855F7" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M13.5 38 H25" stroke="#D8B4FE" strokeWidth="2.2" strokeLinecap="round" />

            <rect x="34" y="34" width="20" height="20" rx="6" fill="#06D6FA" stroke="#0B1120" strokeWidth="2.2" />
            <path d="M37.5 38 H49" stroke="#8CF0FF" strokeWidth="2.2" strokeLinecap="round" />

            {/* Center Sparkle Star */}
            <path
              d="M32 21 L34.8 29.2 L43 32 L34.8 34.8 L32 43 L29.2 34.8 L21 32 L29.2 29.2 Z"
              fill="#FFFDF5"
              stroke="#131C33"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

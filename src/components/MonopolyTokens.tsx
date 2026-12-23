import type { MonopolyTokenId } from '../game/monopolyCore';

interface MonopolyTokenSvgProps {
  token: MonopolyTokenId;
  color: string;
  className?: string;
}

export function MonopolyTokenSvg({
  token,
  color,
  className = 'w-6 h-6',
}: MonopolyTokenSvgProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {token === 'hat' && (
        <g>
          {/* Classic Top Hat */}
          <rect
            x="9"
            y="8"
            width="18"
            height="16"
            rx="3.5"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
          />
          <rect
            x="9.5"
            y="18.5"
            width="17"
            height="4"
            fill="#FFFDF5"
            fillOpacity="0.88"
            stroke="#131C33"
            strokeWidth="1.6"
          />
          <rect
            x="4"
            y="22"
            width="28"
            height="6"
            rx="3"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
          />
          <path d="M12.5 12 V16" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {token === 'bed' && (
        <g>
          {/* Cozy Bed */}
          <rect x="4" y="10" width="4.5" height="19" rx="2" fill={color} stroke="#131C33" strokeWidth="2.2" />
          <rect x="27.5" y="17" width="4.5" height="12" rx="2" fill={color} stroke="#131C33" strokeWidth="2.2" />
          <rect x="6" y="18" width="24" height="7" rx="2" fill="#FFFDF5" stroke="#131C33" strokeWidth="2.2" />
          {/* Pillow */}
          <rect x="9.5" y="14" width="7.5" height="4.5" rx="2" fill="#FFFFFF" stroke="#131C33" strokeWidth="2" />
          {/* Colored Blanket */}
          <path d="M16 18 H28 C29.2 18 30 18.8 30 20 V25 H16 Z" fill={color} stroke="#131C33" strokeWidth="2.2" />
          <path d="M19 21 H27" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {token === 'chess' && (
        <g>
          {/* Chess King / Knight Silhouette */}
          <path d="M18 4 V10 M15 7 H21" stroke="#131C33" strokeWidth="2.8" strokeLinecap="round" />
          <path
            d="M18 10 C22.5 10 25 13 24 17 L21 20 L23 26 H13 L15 20 L12 17 C11 13 13.5 10 18 10 Z"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="8.5" y="25" width="19" height="5.5" rx="2.75" fill={color} stroke="#131C33" strokeWidth="2.4" />
          <circle cx="16" cy="14.5" r="1.7" fill="#FFFFFF" fillOpacity="0.65" />
        </g>
      )}

      {token === 'car' && (
        <g>
          <path
            d="M7 19 L10.5 11.5 C11.2 10 12.6 9 14.3 9 H21.7 C23.4 9 24.8 10 25.5 11.5 L29 19 Z"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M12.5 12.5 H23.5 L25.2 17 H10.8 Z" fill="#FFFDF5" fillOpacity="0.9" stroke="#131C33" strokeWidth="1.6" />
          <rect x="4" y="17.5" width="28" height="8" rx="3.5" fill={color} stroke="#131C33" strokeWidth="2.4" />
          <circle cx="11" cy="26" r="4" fill="#1E293B" stroke="#131C33" strokeWidth="2" />
          <circle cx="11" cy="26" r="1.5" fill="#FFFDF5" />
          <circle cx="25" cy="26" r="4" fill="#1E293B" stroke="#131C33" strokeWidth="2" />
          <circle cx="25" cy="26" r="1.5" fill="#FFFDF5" />
        </g>
      )}

      {token === 'ship' && (
        <g>
          <rect x="16.5" y="6" width="3" height="14" rx="1" fill="#131C33" />
          <path d="M19 7 L28 15 L19 18 Z" fill="#FFFDF5" stroke="#131C33" strokeWidth="2" strokeLinejoin="round" />
          <path d="M17 9 L10 16 L17 18 Z" fill={color} stroke="#131C33" strokeWidth="2" strokeLinejoin="round" />
          <path
            d="M5 19 H31 L27.5 27.5 C26.8 28.5 25.6 29 24.4 29 H11.6 C10.4 29 9.2 28.5 8.5 27.5 Z"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M9.5 23 H26.5" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {token === 'crown' && (
        <g>
          <path
            d="M5.5 24 L4.5 11.5 L12.5 17 L18 8 L23.5 17 L31.5 11.5 L30.5 24 Z"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="5" y="23.5" width="26" height="5.5" rx="2.75" fill={color} stroke="#131C33" strokeWidth="2.4" />
          <circle cx="18" cy="18.5" r="2.2" fill="#FFFDF5" stroke="#131C33" strokeWidth="1.4" />
        </g>
      )}

      {token === 'rocket' && (
        <g>
          <path
            d="M18 4 C23.5 9.5 24.5 16.5 23 23 H13 C11.5 16.5 12.5 9.5 18 4 Z"
            fill={color}
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="14" r="3.4" fill="#FFFDF5" stroke="#131C33" strokeWidth="2" />
          <path d="M12.5 18 L7.5 24 L13 23 Z" fill={color} stroke="#131C33" strokeWidth="2" strokeLinejoin="round" />
          <path d="M23.5 18 L28.5 24 L23 23 Z" fill={color} stroke="#131C33" strokeWidth="2" strokeLinejoin="round" />
          <path d="M15 24 L18 31.5 L21 24 Z" fill="#FFD22E" stroke="#131C33" strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      )}

      {token === 'paw' && (
        <g>
          <ellipse cx="18" cy="22.5" rx="7.5" ry="6" fill={color} stroke="#131C33" strokeWidth="2.4" />
          <circle cx="9.5" cy="15.5" r="3.3" fill={color} stroke="#131C33" strokeWidth="2.1" />
          <circle cx="14.5" cy="10.5" r="3.3" fill={color} stroke="#131C33" strokeWidth="2.1" />
          <circle cx="21.5" cy="10.5" r="3.3" fill={color} stroke="#131C33" strokeWidth="2.1" />
          <circle cx="26.5" cy="15.5" r="3.3" fill={color} stroke="#131C33" strokeWidth="2.1" />
          <circle cx="16" cy="21" r="1.5" fill="#FFFFFF" fillOpacity="0.6" />
        </g>
      )}
    </svg>
  );
}

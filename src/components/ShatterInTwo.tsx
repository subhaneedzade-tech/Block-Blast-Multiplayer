import type { ReactNode } from 'react';

const SHATTER_VARIANTS = [
  {
    leftClip:
      'polygon(0% 0%, 54% 0%, 44% 28%, 57% 52%, 41% 76%, 51% 100%, 0% 100%)',
    rightClip:
      'polygon(54% 0%, 100% 0%, 100% 100%, 51% 100%, 41% 76%, 57% 52%, 44% 28%)',
    lx: -11,
    ly: 6,
    lrot: -8,
    rx: 12,
    ry: 13,
    rrot: 9,
  },
  {
    leftClip:
      'polygon(0% 0%, 48% 0%, 56% 26%, 41% 52%, 55% 78%, 45% 100%, 0% 100%)',
    rightClip:
      'polygon(48% 0%, 100% 0%, 100% 100%, 45% 100%, 55% 78%, 41% 52%, 56% 26%)',
    lx: -13,
    ly: 10,
    lrot: -10,
    rx: 10,
    ry: 5,
    rrot: 7,
  },
  {
    leftClip:
      'polygon(0% 0%, 58% 0%, 46% 32%, 55% 58%, 43% 80%, 50% 100%, 0% 100%)',
    rightClip:
      'polygon(58% 0%, 100% 0%, 100% 100%, 50% 100%, 43% 80%, 55% 58%, 46% 32%)',
    lx: -9,
    ly: 12,
    lrot: -6,
    rx: 13,
    ry: 8,
    rrot: 11,
  },
];

export function ShatterInTwo({
  broken,
  variant = 0,
  className = '',
  children,
}: {
  broken: boolean;
  variant?: number;
  className?: string;
  children: ReactNode;
}) {
  if (!broken) {
    return <>{children}</>;
  }
  const v = SHATTER_VARIANTS[variant % SHATTER_VARIANTS.length];
  return (
    <div className={`relative pointer-events-none select-none ${className}`}>
      <div className="invisible" aria-hidden="true">
        {children}
      </div>
      <div
        className="absolute inset-0 transition-transform duration-700"
        style={{
          clipPath: v.leftClip,
          transform: `translate3d(${v.lx}px, ${v.ly}px, 0) rotate(${v.lrot}deg)`,
          filter:
            'brightness(0.84) saturate(0.75) drop-shadow(0 4px 6px rgba(2,6,23,0.55))',
        }}
      >
        {children}
      </div>
      <div
        className="absolute inset-0 transition-transform duration-700"
        aria-hidden="true"
        style={{
          clipPath: v.rightClip,
          transform: `translate3d(${v.rx}px, ${v.ry}px, 0) rotate(${v.rrot}deg)`,
          filter:
            'brightness(0.78) saturate(0.7) drop-shadow(0 5px 8px rgba(2,6,23,0.6))',
        }}
      >
        {children}
      </div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20 opacity-90"
      >
        <path
          d="M52 2 L44 29 L56 51 L42 75 L50 98"
          fill="none"
          stroke="#091529"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M52 2 L44 29 L56 51 L42 75 L50 98"
          fill="none"
          stroke="#BAE6FD"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

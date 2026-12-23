import {
  Crown,
  Fish,
  Flame,
  Gem,
  Grid2X2,
  Rocket,
  Star,
  Zap,
} from 'lucide-react';

interface PlayerAvatarProps {
  avatarId?: string;
  avatarColor?: string;
  avatarPhoto?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 rounded-lg border-[1.5px]',
  sm: 'w-9 h-9 rounded-xl border-2',
  md: 'w-12 h-12 rounded-xl border-2',
  lg: 'w-16 h-16 rounded-2xl border-[2.5px]',
};

const ICON_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
};

export function AvatarPresetGlyph({
  avatarId = 'block',
  className = 'w-5 h-5',
}: {
  avatarId?: string;
  className?: string;
}) {
  switch (avatarId) {
    case 'crown':
      return <Crown className={className} strokeWidth={2.5} />;
    case 'rocket':
      return <Rocket className={className} strokeWidth={2.5} />;
    case 'fish':
      return <Fish className={className} strokeWidth={2.5} />;
    case 'flame':
      return <Flame className={className} strokeWidth={2.5} />;
    case 'gem':
      return <Gem className={className} strokeWidth={2.5} />;
    case 'bolt':
      return <Zap className={className} strokeWidth={2.5} />;
    case 'star':
      return <Star className={className} strokeWidth={2.5} />;
    case 'block':
    default:
      return <Grid2X2 className={className} strokeWidth={2.5} />;
  }
}

export function PlayerAvatar({
  avatarId = 'block',
  avatarColor = '#FFD22E',
  avatarPhoto = '',
  size = 'sm',
  className = '',
}: PlayerAvatarProps) {
  const safeColor = /^#[0-9A-Fa-f]{6}$/.test(avatarColor)
    ? avatarColor
    : '#FFD22E';
  const hasPhoto = Boolean(avatarPhoto && avatarPhoto.startsWith('data:image/'));

  return (
    <div
      style={hasPhoto ? undefined : { backgroundColor: safeColor }}
      className={`${SIZE_CLASSES[size]} border-[#131C33] overflow-hidden flex items-center justify-center text-[#131C33] shrink-0 bg-white ${className}`}
    >
      {hasPhoto ? (
        <img
          src={avatarPhoto}
          alt=""
          className="w-full h-full object-cover"
        />
      ) : (
        <AvatarPresetGlyph avatarId={avatarId} className={ICON_CLASSES[size]} />
      )}
    </div>
  );
}

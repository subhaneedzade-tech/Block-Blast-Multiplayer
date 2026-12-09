import { type CSSProperties, memo } from 'react';
import {
  type BlockMaterialTheme,
  THEME_STAGES,
  type ThemeStage,
} from '../game/themes';

export type ClearAnimStyle = 'burst' | 'spin' | 'shatter' | 'cascade';

interface BlockTileProps {
  stage?: ThemeStage;
  material?: BlockMaterialTheme;
  ghost?: boolean;
  opponentGhost?: boolean;
  highlightClear?: boolean;
  clearing?: boolean;
  clearAnim?: ClearAnimStyle;
  clearDelayMs?: number;
  clearScatter?: { x: number; y: number };
  justPlaced?: boolean;
  dimmed?: boolean;
  className?: string;
}

export const BlockTile = memo(function BlockTile({
  stage = THEME_STAGES[0],
  material = 'ceramic',
  ghost = false,
  opponentGhost = false,
  highlightClear = false,
  clearing = false,
  clearAnim = 'burst',
  clearDelayMs = 0,
  clearScatter,
  justPlaced = false,
  dimmed = false,
  className = '',
}: BlockTileProps) {
  const radiusClass =
    material === 'arcade'
      ? 'rounded-[2px]'
      : material === 'minimal'
      ? 'rounded-[5px]'
      : 'rounded-[6px]';

  let boxShadow = `inset 0 2px 0 ${stage.topBevel}, inset 0 -3px 0 ${stage.bottomBevel}`;
  let background = stage.blockBg;
  let border: string | undefined;

  if (opponentGhost) {
    background = 'rgba(56, 189, 248, 0.24)';
    boxShadow = 'inset 0 0 8px rgba(56, 189, 248, 0.35)';
    border = '1.5px dashed rgba(125, 211, 252, 0.9)';
  } else if (material === 'glass') {
    background = `linear-gradient(155deg, ${stage.topBevel} 0%, ${stage.blockBg} 55%, ${stage.bottomBevel} 100%)`;
    boxShadow = `inset 0 1px 1px rgba(255,255,255,0.65), 0 2px 6px ${stage.glow}`;
    border = '1px solid rgba(255,255,255,0.35)';
  } else if (material === 'minimal') {
    boxShadow = 'none';
    border = `1px solid ${stage.bottomBevel}`;
  } else if (material === 'arcade') {
    boxShadow = `inset 3px 3px 0 ${stage.topBevel}, inset -3px -3px 0 ${stage.bottomBevel}`;
  }

  if (highlightClear && !opponentGhost) {
    boxShadow = `${boxShadow !== 'none' ? `${boxShadow}, ` : ''}0 0 12px ${stage.glow}`;
  }

  const clearClass = clearing
    ? clearAnim === 'spin'
      ? 'animate-clear-spin'
      : clearAnim === 'shatter'
      ? 'animate-clear-shatter'
      : clearAnim === 'cascade'
      ? 'animate-clear-cascade'
      : 'animate-clear-burst'
    : justPlaced
    ? 'animate-tile-place'
    : '';

  const customVars: CSSProperties & { '--tx'?: string; '--ty'?: string } = {
    background,
    border,
    opacity: opponentGhost
      ? 0.92
      : ghost
      ? 0.45
      : dimmed
      ? 0.35
      : material === 'glass'
      ? 0.92
      : 1,
    boxShadow,
    outline:
      highlightClear && !opponentGhost
        ? '2px solid rgba(255,255,255,0.8)'
        : undefined,
    animationDelay: clearing && clearDelayMs > 0 ? `${clearDelayMs}ms` : undefined,
  };

  if (clearing && clearScatter) {
    customVars['--tx'] = `${clearScatter.x}px`;
    customVars['--ty'] = `${clearScatter.y}px`;
  }

  return (
    <div
      className={`relative w-full h-full ${radiusClass} select-none ${clearClass} ${className}`}
      style={customVars}
    >
      {!opponentGhost && material === 'ceramic' && (
        <div
          className="absolute inset-[18%] rounded-[3px] pointer-events-none"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 65%)',
          }}
        />
      )}
      {!opponentGhost && material === 'glass' && (
        <div
          className="absolute inset-x-[12%] top-[10%] h-[32%] rounded-full pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
      )}
      {!opponentGhost && material === 'minimal' && (
        <div
          className="absolute inset-[24%] rounded-[2px] pointer-events-none"
          style={{
            border: '1px solid rgba(255,255,255,0.22)',
          }}
        />
      )}
    </div>
  );
});

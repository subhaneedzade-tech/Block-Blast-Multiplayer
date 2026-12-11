import { type CSSProperties, memo } from 'react';
import {
  type BlockMaterialTheme,
  THEME_STAGES,
  type ThemeStage,
  getBlockColorStyle,
} from '../game/themes';

export type ClearAnimStyle = 'burst' | 'spin' | 'shatter' | 'cascade';

interface BlockTileProps {
  colorId?: number;
  stageShift?: number;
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
  largeRadius?: boolean;
  onLightBoard?: boolean;
  className?: string;
}

export const BlockTile = memo(function BlockTile({
  colorId,
  stageShift = 0,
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
  largeRadius = false,
  onLightBoard = false,
  className = '',
}: BlockTileProps) {
  const colorStyle =
    colorId && colorId > 0
      ? getBlockColorStyle(colorId, stageShift)
      : {
          blockBg: stage.blockBg,
          topBevel: stage.topBevel,
          bottomBevel: stage.bottomBevel,
          glow: stage.glow,
        };

  const radiusClass =
    material === 'arcade'
      ? 'rounded-[4px]'
      : material === 'minimal'
      ? 'rounded-[6px]'
      : largeRadius
      ? 'rounded-[8px]'
      : 'rounded-[6px]';

  // Crisp cel-shaded Pop-Art 3D block bevels matching Design #4
  let boxShadow = `inset 2px 2px 0 ${colorStyle.topBevel}, inset -2px -3px 0 ${colorStyle.bottomBevel}, 0 2px 0 rgba(19, 28, 51, 0.35)`;
  let background = colorStyle.blockBg;
  let border: string | undefined = '1.5px solid rgba(19, 28, 51, 0.38)';

  if (opponentGhost) {
    background = 'rgba(6, 214, 250, 0.25)';
    boxShadow = 'inset 0 0 8px rgba(6, 214, 250, 0.45)';
    border = '1.5px dashed rgba(140, 240, 255, 0.9)';
  } else if (ghost) {
    if (onLightBoard) {
      background = colorStyle.blockBg;
      boxShadow = `inset 0 0 0 1.5px rgba(255, 255, 255, 0.55)`;
      border = `2px dashed ${colorStyle.bottomBevel}`;
    } else {
      background = 'rgba(255, 253, 245, 0.78)';
      boxShadow = 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.95)';
      border = '1.5px solid rgba(255, 255, 255, 0.9)';
    }
  } else if (material === 'glass') {
    background = `linear-gradient(155deg, ${colorStyle.topBevel} 0%, ${colorStyle.blockBg} 52%, ${colorStyle.bottomBevel} 100%)`;
    boxShadow = `inset 0 1.5px 1px rgba(255,255,255,0.75), inset 0 -2px 0 ${colorStyle.bottomBevel}, 0 2px 6px ${colorStyle.glow}`;
    border = '1.5px solid rgba(255,255,255,0.5)';
  } else if (material === 'minimal') {
    background = colorStyle.blockBg;
    boxShadow = `inset 0 1.5px 0 rgba(255,255,255,0.45)`;
    border = `1.5px solid ${colorStyle.bottomBevel}`;
  } else if (material === 'arcade') {
    background = colorStyle.blockBg;
    boxShadow = `inset 3px 3px 0 ${colorStyle.topBevel}, inset -3px -3px 0 ${colorStyle.bottomBevel}`;
    border = '1.5px solid rgba(19, 28, 51, 0.55)';
  }

  if (highlightClear && !opponentGhost && !ghost) {
    boxShadow = `${boxShadow}, 0 0 14px ${colorStyle.glow}, inset 0 0 0 1.5px rgba(255, 255, 255, 0.9)`;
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
      ? onLightBoard
        ? 0.52
        : 0.72
      : dimmed
      ? 0.38
      : material === 'glass'
      ? 0.94
      : 1,
    boxShadow,
    outline:
      highlightClear && !opponentGhost
        ? onLightBoard
          ? '2px solid #FFD22E'
          : '2px solid rgba(255, 255, 255, 0.95)'
        : undefined,
    animationDelay: clearing && clearDelayMs > 0 ? `${clearDelayMs}ms` : undefined,
  };

  if (clearing && clearScatter) {
    customVars['--tx'] = `${clearScatter.x}px`;
    customVars['--ty'] = `${clearScatter.y}px`;
  }

  return (
    <div
      className={`relative w-full h-full ${radiusClass} select-none transition-[opacity,box-shadow] duration-150 ${clearClass} ${className}`}
      style={customVars}
    >
      {!opponentGhost && !ghost && material === 'ceramic' && (
        <div
          className="absolute inset-[17%] rounded-[3px] pointer-events-none"
          style={{
            borderTop: '1.5px solid rgba(255, 255, 255, 0.48)',
            borderLeft: '1.5px solid rgba(255, 255, 255, 0.3)',
            background:
              'linear-gradient(145deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 65%)',
          }}
        />
      )}
      {!opponentGhost && !ghost && material === 'glass' && (
        <div
          className="absolute inset-x-[12%] top-[10%] h-[34%] rounded-full pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
      )}
      {!opponentGhost && !ghost && material === 'minimal' && (
        <div
          className="absolute inset-[22%] rounded-[2px] pointer-events-none"
          style={{
            border: '1px solid rgba(255,255,255,0.34)',
          }}
        />
      )}
    </div>
  );
});

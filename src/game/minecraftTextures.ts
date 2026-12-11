import * as THREE from 'three';
import {
  AtlasTile,
  BLOCK_DEFS,
  BlockId,
  MC_MAX_X,
  MC_MAX_Z,
  MC_MIN_X,
  MC_MIN_Z,
  MC_WORLD_SIZE_Y,
  getBlock,
} from './minecraftCore';

const TILE_PX = 16;
const ATLAS_GRID = 16; // 16x16 tiles = 256x256 texture

function pxRand(x: number, y: number, salt: number): number {
  let n = Math.imul(x + 37, 374761393) + Math.imul(y + 19, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function shadeHex(hex: string, delta: number): string {
  const num = Number.parseInt(hex.slice(1), 16);
  const r = clampByte(((num >> 16) & 255) + delta);
  const g = clampByte(((num >> 8) & 255) + delta);
  const b = clampByte((num & 255) + delta);
  return `rgb(${r},${g},${b})`;
}

function drawNoisyTile(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  baseHex: string,
  variance: number,
  salt: number
) {
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const r = pxRand(x, y, salt);
      const delta = (r - 0.5) * 2 * variance;
      ctx.fillStyle = shadeHex(baseHex, delta);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawTilePixelArt(
  ctx: CanvasRenderingContext2D,
  tileId: number,
  ox: number,
  oy: number
) {
  switch (tileId) {
    case AtlasTile.GrassTop:
      drawNoisyTile(ctx, ox, oy, '#5EB846', 20, 11);
      for (let i = 0; i < 18; i++) {
        const px = Math.floor(pxRand(i, 1, 91) * 16);
        const py = Math.floor(pxRand(i, 2, 91) * 16);
        ctx.fillStyle = '#439632';
        ctx.fillRect(ox + px, oy + py, 1, 1);
      }
      break;

    case AtlasTile.GrassSide:
      drawNoisyTile(ctx, ox, oy, '#8B5A3C', 18, 22);
      for (let x = 0; x < TILE_PX; x++) {
        const drop = 3 + Math.floor(pxRand(x, 0, 33) * 3);
        for (let y = 0; y < drop; y++) {
          ctx.fillStyle = y === drop - 1 ? '#479434' : '#5EB846';
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;

    case AtlasTile.Dirt:
      drawNoisyTile(ctx, ox, oy, '#8B5A3C', 20, 44);
      for (let i = 0; i < 12; i++) {
        const px = Math.floor(pxRand(i, 3, 55) * 15);
        const py = Math.floor(pxRand(i, 4, 55) * 15);
        ctx.fillStyle = '#6A422B';
        ctx.fillRect(ox + px, oy + py, 2, 1);
      }
      break;

    case AtlasTile.Stone:
      drawNoisyTile(ctx, ox, oy, '#80858E', 16, 66);
      for (let y = 2; y < 15; y += 4) {
        const xOff = Math.floor(pxRand(y, 1, 77) * 8);
        ctx.fillStyle = '#686D75';
        ctx.fillRect(ox + xOff, oy + y, 4, 1);
      }
      break;

    case AtlasTile.Cobblestone:
      drawNoisyTile(ctx, ox, oy, '#6D727B', 14, 88);
      ctx.fillStyle = '#52575E';
      ctx.fillRect(ox, oy + 4, 16, 1);
      ctx.fillRect(ox, oy + 10, 16, 1);
      ctx.fillRect(ox + 5, oy, 1, 5);
      ctx.fillRect(ox + 11, oy + 5, 1, 5);
      ctx.fillRect(ox + 7, oy + 11, 1, 5);
      ctx.fillStyle = '#9298A3';
      ctx.fillRect(ox + 1, oy + 1, 3, 2);
      ctx.fillRect(ox + 7, oy + 6, 3, 2);
      ctx.fillRect(ox + 2, oy + 12, 4, 2);
      break;

    case AtlasTile.OakLogSide:
      for (let x = 0; x < TILE_PX; x++) {
        for (let y = 0; y < TILE_PX; y++) {
          const streak = x % 3 === 0 ? -16 : x % 2 === 0 ? 8 : 0;
          const grain = (pxRand(x, y, 102) - 0.5) * 16;
          ctx.fillStyle = shadeHex('#6E4C2D', streak + grain);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;

    case AtlasTile.OakLogTop:
      drawNoisyTile(ctx, ox, oy, '#6E4C2D', 10, 111);
      ctx.fillStyle = '#C69E68';
      ctx.fillRect(ox + 2, oy + 2, 12, 12);
      ctx.fillStyle = '#A87D49';
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      ctx.fillStyle = '#C69E68';
      ctx.fillRect(ox + 6, oy + 6, 4, 4);
      break;

    case AtlasTile.OakPlanks:
      drawNoisyTile(ctx, ox, oy, '#BD8F58', 14, 120);
      ctx.fillStyle = '#8C6234';
      for (let y = 0; y < 16; y += 4) {
        ctx.fillRect(ox, oy + y, 16, 1);
      }
      ctx.fillRect(ox + 7, oy, 1, 4);
      ctx.fillRect(ox + 12, oy + 4, 1, 4);
      ctx.fillRect(ox + 4, oy + 8, 1, 4);
      ctx.fillRect(ox + 10, oy + 12, 1, 4);
      break;

    case AtlasTile.Leaves:
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = pxRand(x, y, 130);
          ctx.fillStyle =
            r > 0.7 ? '#4DB33D' : r > 0.3 ? '#3A8E34' : '#266524';
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;

    case AtlasTile.Sand:
      drawNoisyTile(ctx, ox, oy, '#E4D196', 14, 140);
      break;

    case AtlasTile.Water:
      drawNoisyTile(ctx, ox, oy, '#2D8FF0', 18, 150);
      ctx.fillStyle = '#6DC4FF';
      ctx.fillRect(ox + 2, oy + 4, 5, 1);
      ctx.fillRect(ox + 8, oy + 11, 6, 1);
      break;

    case AtlasTile.Glass:
      ctx.fillStyle = 'rgba(200, 244, 255, 0.28)';
      ctx.fillRect(ox, oy, 16, 16);
      ctx.fillStyle = '#BCEEFF';
      ctx.fillRect(ox, oy, 16, 1);
      ctx.fillRect(ox, oy + 15, 16, 1);
      ctx.fillRect(ox, oy, 1, 16);
      ctx.fillRect(ox + 15, oy, 1, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(ox + 3, oy + 3, 2, 1);
      ctx.fillRect(ox + 4, oy + 4, 2, 1);
      ctx.fillRect(ox + 10, oy + 10, 2, 1);
      break;

    case AtlasTile.Bricks:
      drawNoisyTile(ctx, ox, oy, '#AE4E3D', 14, 160);
      ctx.fillStyle = '#D2CBC4';
      for (let y = 0; y < 16; y += 4) {
        ctx.fillRect(ox, oy + y, 16, 1);
      }
      for (let r = 0; r < 4; r++) {
        const y = r * 4 + 1;
        const offset = r % 2 === 0 ? 4 : 8;
        ctx.fillRect(ox + offset, oy + y, 1, 3);
        ctx.fillRect(ox + ((offset + 8) % 16), oy + y, 1, 3);
      }
      break;

    case AtlasTile.CoalOre:
    case AtlasTile.IronOre:
    case AtlasTile.GoldOre:
    case AtlasTile.DiamondOre: {
      drawNoisyTile(ctx, ox, oy, '#80858E', 14, 66);
      const oreColor =
        tileId === AtlasTile.CoalOre
          ? '#1F2329'
          : tileId === AtlasTile.IronOre
          ? '#DFB895'
          : tileId === AtlasTile.GoldOre
          ? '#FAD02C'
          : '#38F0FF';
      const highlight =
        tileId === AtlasTile.DiamondOre
          ? '#A8FFFF'
          : tileId === AtlasTile.GoldOre
          ? '#FFF394'
          : oreColor;
      const specks = [
        [3, 3],
        [4, 4],
        [10, 3],
        [11, 2],
        [6, 8],
        [7, 9],
        [11, 11],
        [12, 11],
        [3, 12],
      ];
      for (const [sx, sy] of specks) {
        ctx.fillStyle = oreColor;
        ctx.fillRect(ox + sx, oy + sy, 2, 2);
        ctx.fillStyle = highlight;
        ctx.fillRect(ox + sx, oy + sy, 1, 1);
      }
      break;
    }

    case AtlasTile.DiamondBlock:
      drawNoisyTile(ctx, ox, oy, '#43E6F4', 12, 175);
      ctx.fillStyle = '#9CF8FF';
      ctx.fillRect(ox + 1, oy + 1, 14, 1);
      ctx.fillRect(ox + 1, oy + 1, 1, 14);
      ctx.fillStyle = '#1FB4C7';
      ctx.fillRect(ox + 1, oy + 14, 14, 1);
      ctx.fillRect(ox + 14, oy + 1, 1, 14);
      ctx.fillStyle = '#E6FFFF';
      ctx.fillRect(ox + 4, oy + 4, 3, 2);
      break;

    case AtlasTile.GoldBlock:
      drawNoisyTile(ctx, ox, oy, '#F7CA26', 12, 180);
      ctx.fillStyle = '#FFF28A';
      ctx.fillRect(ox + 1, oy + 1, 14, 1);
      ctx.fillRect(ox + 1, oy + 1, 1, 14);
      ctx.fillStyle = '#C9960C';
      ctx.fillRect(ox + 1, oy + 14, 14, 1);
      ctx.fillRect(ox + 14, oy + 1, 1, 14);
      break;

    case AtlasTile.CraftingTop:
      drawNoisyTile(ctx, ox, oy, '#B9854B', 10, 190);
      ctx.fillStyle = '#5E3E1F';
      ctx.fillRect(ox + 1, oy + 1, 14, 14);
      ctx.fillStyle = '#C99658';
      for (let gy = 0; gy < 3; gy++) {
        for (let gx = 0; gx < 3; gx++) {
          ctx.fillRect(ox + 2 + gx * 4, oy + 2 + gy * 4, 3, 3);
        }
      }
      break;

    case AtlasTile.CraftingSide:
      drawNoisyTile(ctx, ox, oy, '#BD8F58', 10, 195);
      ctx.fillStyle = '#6C4926';
      ctx.fillRect(ox, oy, 16, 3);
      ctx.fillStyle = '#8994A1';
      ctx.fillRect(ox + 3, oy + 5, 3, 7);
      ctx.fillStyle = '#4B321A';
      ctx.fillRect(ox + 10, oy + 5, 2, 7);
      break;

    case AtlasTile.FurnaceFront:
      drawNoisyTile(ctx, ox, oy, '#7E848E', 12, 200);
      ctx.fillStyle = '#24272C';
      ctx.fillRect(ox + 4, oy + 3, 8, 4);
      ctx.fillRect(ox + 4, oy + 9, 8, 5);
      ctx.fillStyle = '#FF7B24';
      ctx.fillRect(ox + 5, oy + 11, 6, 3);
      ctx.fillStyle = '#FFD24D';
      ctx.fillRect(ox + 6, oy + 12, 4, 2);
      break;

    case AtlasTile.FurnaceSide:
      drawNoisyTile(ctx, ox, oy, '#777D86', 14, 205);
      ctx.fillStyle = '#5D626B';
      ctx.fillRect(ox, oy + 1, 16, 1);
      ctx.fillRect(ox, oy + 14, 16, 1);
      break;

    case AtlasTile.ChestFront:
      drawNoisyTile(ctx, ox, oy, '#B97E34', 10, 210);
      ctx.fillStyle = '#4A2F12';
      ctx.fillRect(ox, oy, 16, 1);
      ctx.fillRect(ox, oy + 15, 16, 1);
      ctx.fillRect(ox, oy, 1, 16);
      ctx.fillRect(ox + 15, oy, 1, 16);
      ctx.fillRect(ox + 1, oy + 5, 14, 1);
      ctx.fillStyle = '#E6E9ED';
      ctx.fillRect(ox + 7, oy + 4, 2, 4);
      break;

    case AtlasTile.ChestTop:
      drawNoisyTile(ctx, ox, oy, '#C2873B', 10, 215);
      ctx.fillStyle = '#4A2F12';
      ctx.fillRect(ox, oy, 16, 1);
      ctx.fillRect(ox, oy + 15, 16, 1);
      ctx.fillRect(ox, oy, 1, 16);
      ctx.fillRect(ox + 15, oy, 1, 16);
      break;

    case AtlasTile.Glowstone:
      drawNoisyTile(ctx, ox, oy, '#E0A842', 16, 220);
      ctx.fillStyle = '#FFF399';
      ctx.fillRect(ox + 2, oy + 2, 5, 5);
      ctx.fillRect(ox + 9, oy + 4, 4, 4);
      ctx.fillRect(ox + 4, oy + 9, 7, 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(ox + 3, oy + 3, 2, 2);
      ctx.fillRect(ox + 6, oy + 10, 3, 2);
      break;

    case AtlasTile.TntSide:
      drawNoisyTile(ctx, ox, oy, '#D93B2C', 10, 230);
      ctx.fillStyle = '#F3F4F6';
      ctx.fillRect(ox, oy + 5, 16, 6);
      // Tiny crisp TNT pixel letters
      ctx.fillStyle = '#141820';
      // T
      ctx.fillRect(ox + 2, oy + 6, 3, 1);
      ctx.fillRect(ox + 3, oy + 6, 1, 4);
      // N
      ctx.fillRect(ox + 6, oy + 6, 1, 4);
      ctx.fillRect(ox + 7, oy + 7, 1, 1);
      ctx.fillRect(ox + 8, oy + 8, 1, 1);
      ctx.fillRect(ox + 9, oy + 6, 1, 4);
      // T
      ctx.fillRect(ox + 11, oy + 6, 3, 1);
      ctx.fillRect(ox + 12, oy + 6, 1, 4);
      break;

    case AtlasTile.TntTop:
      drawNoisyTile(ctx, ox, oy, '#B93024', 10, 235);
      ctx.fillStyle = '#4A4E57';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#1E222A';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
      break;

    case AtlasTile.Obsidian:
      drawNoisyTile(ctx, ox, oy, '#241438', 16, 240);
      ctx.fillStyle = '#4F2B7B';
      ctx.fillRect(ox + 3, oy + 2, 2, 3);
      ctx.fillRect(ox + 10, oy + 9, 3, 2);
      break;

    case AtlasTile.Bedrock:
      drawNoisyTile(ctx, ox, oy, '#42444B', 28, 245);
      break;

    case AtlasTile.Snow:
      drawNoisyTile(ctx, ox, oy, '#F1F8FF', 8, 250);
      ctx.fillStyle = '#DCEBF9';
      ctx.fillRect(ox + 2, oy + 12, 12, 2);
      break;

    case AtlasTile.WoolWhite:
      drawNoisyTile(ctx, ox, oy, '#ECEFF4', 10, 255);
      break;
    case AtlasTile.WoolRed:
      drawNoisyTile(ctx, ox, oy, '#DC3C34', 12, 260);
      break;
    case AtlasTile.WoolCyan:
      drawNoisyTile(ctx, ox, oy, '#15BAD6', 12, 265);
      break;
    case AtlasTile.WoolYellow:
      drawNoisyTile(ctx, ox, oy, '#F6C928', 12, 270);
      break;
    case AtlasTile.WoolGreen:
      drawNoisyTile(ctx, ox, oy, '#38A849', 12, 275);
      break;
  }
}

let cachedAtlasCanvas: HTMLCanvasElement | null = null;
const spriteUrlCache = new Map<BlockId, string>();

export function getAtlasCanvas(): HTMLCanvasElement {
  if (cachedAtlasCanvas) return cachedAtlasCanvas;
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_GRID * TILE_PX;
  canvas.height = ATLAS_GRID * TILE_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let tile = 0; tile <= AtlasTile.WoolGreen; tile++) {
    const col = tile % ATLAS_GRID;
    const row = Math.floor(tile / ATLAS_GRID);
    drawTilePixelArt(ctx, tile, col * TILE_PX, row * TILE_PX);
  }

  cachedAtlasCanvas = canvas;
  return canvas;
}

export function createMinecraftAtlasTexture(): THREE.CanvasTexture {
  const canvas = getAtlasCanvas();
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getBlockSpriteUrl(blockId: BlockId): string {
  const existing = spriteUrlCache.get(blockId);
  if (existing) return existing;

  const def = BLOCK_DEFS[blockId];
  const atlas = getAtlasCanvas();
  const tile = def.tileSide;
  const col = tile % ATLAS_GRID;
  const row = Math.floor(tile / ATLAS_GRID);

  const c = document.createElement('canvas');
  c.width = TILE_PX;
  c.height = TILE_PX;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlas,
    col * TILE_PX,
    row * TILE_PX,
    TILE_PX,
    TILE_PX,
    0,
    0,
    TILE_PX,
    TILE_PX
  );
  const url = c.toDataURL();
  spriteUrlCache.set(blockId, url);
  return url;
}

interface MeshAccumulator {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
  vertexCount: number;
}

function createAcc(): MeshAccumulator {
  return {
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    indices: [],
    vertexCount: 0,
  };
}

function pushFace(
  acc: MeshAccumulator,
  v0: [number, number, number],
  v1: [number, number, number],
  v2: [number, number, number],
  v3: [number, number, number],
  normal: [number, number, number],
  tileId: number,
  shade: number
) {
  const col = tileId % ATLAS_GRID;
  const row = Math.floor(tileId / ATLAS_GRID);
  const eps = 0.0015;
  const u0 = col / ATLAS_GRID + eps;
  const u1 = (col + 1) / ATLAS_GRID - eps;
  // CanvasTexture flipY = true by default -> row 0 is at v=1
  const vTop = 1 - row / ATLAS_GRID - eps;
  const vBottom = 1 - (row + 1) / ATLAS_GRID + eps;

  const base = acc.vertexCount;
  acc.positions.push(...v0, ...v1, ...v2, ...v3);
  for (let i = 0; i < 4; i++) {
    acc.normals.push(...normal);
    acc.colors.push(shade, shade, shade);
  }
  acc.uvs.push(u0, vBottom, u1, vBottom, u1, vTop, u0, vTop);
  acc.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  acc.vertexCount += 4;
}

function toBufferGeometry(acc: MeshAccumulator): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(acc.colors, 3));
  geo.setIndex(acc.indices);
  geo.computeBoundingSphere();
  return geo;
}

function shouldRenderFace(self: BlockId, neighbor: BlockId): boolean {
  if (self === BlockId.Air) return false;
  if (neighbor === BlockId.Air) return true;
  if (self === neighbor) return false;
  const selfTrans = BLOCK_DEFS[self].translucent;
  const neighTrans = BLOCK_DEFS[neighbor].translucent;
  if (!selfTrans && neighTrans) return true;
  if (selfTrans && !neighTrans) return false;
  if (selfTrans && neighTrans) return false;
  return false;
}

export function buildWorldGeometries(blocks: Uint8Array): {
  opaqueGeo: THREE.BufferGeometry;
  translucentGeo: THREE.BufferGeometry;
} {
  const opaque = createAcc();
  const trans = createAcc();

  for (let y = 0; y < MC_WORLD_SIZE_Y; y++) {
    for (let z = MC_MIN_Z; z <= MC_MAX_Z; z++) {
      for (let x = MC_MIN_X; x <= MC_MAX_X; x++) {
        const b = getBlock(blocks, x, y, z);
        if (b === BlockId.Air) continue;
        const def = BLOCK_DEFS[b];
        const acc = def.translucent ? trans : opaque;
        const glowBoost = b === BlockId.Glowstone ? 1.18 : 1.0;

        // Top (+Y)
        const nTop = getBlock(blocks, x, y + 1, z);
        if (shouldRenderFace(b, nTop)) {
          const yOff = b === BlockId.Water && nTop === BlockId.Air ? 0.88 : 1;
          pushFace(
            acc,
            [x, y + yOff, z + 1],
            [x + 1, y + yOff, z + 1],
            [x + 1, y + yOff, z],
            [x, y + yOff, z],
            [0, 1, 0],
            def.tileTop,
            1.0 * glowBoost
          );
        }

        // Bottom (-Y)
        if (y > 0 && shouldRenderFace(b, getBlock(blocks, x, y - 1, z))) {
          pushFace(
            acc,
            [x, y, z],
            [x + 1, y, z],
            [x + 1, y, z + 1],
            [x, y, z + 1],
            [0, -1, 0],
            def.tileBottom,
            0.58 * glowBoost
          );
        }

        // South (+Z)
        if (shouldRenderFace(b, getBlock(blocks, x, y, z + 1))) {
          const yTop = b === BlockId.Water && nTop === BlockId.Air ? 0.88 : 1;
          pushFace(
            acc,
            [x, y, z + 1],
            [x + 1, y, z + 1],
            [x + 1, y + yTop, z + 1],
            [x, y + yTop, z + 1],
            [0, 0, 1],
            def.tileSide,
            0.86 * glowBoost
          );
        }

        // North (-Z)
        if (shouldRenderFace(b, getBlock(blocks, x, y, z - 1))) {
          const yTop = b === BlockId.Water && nTop === BlockId.Air ? 0.88 : 1;
          pushFace(
            acc,
            [x + 1, y, z],
            [x, y, z],
            [x, y + yTop, z],
            [x + 1, y + yTop, z],
            [0, 0, -1],
            def.tileSide,
            0.86 * glowBoost
          );
        }

        // East (+X)
        if (shouldRenderFace(b, getBlock(blocks, x + 1, y, z))) {
          const yTop = b === BlockId.Water && nTop === BlockId.Air ? 0.88 : 1;
          pushFace(
            acc,
            [x + 1, y, z + 1],
            [x + 1, y, z],
            [x + 1, y + yTop, z],
            [x + 1, y + yTop, z + 1],
            [1, 0, 0],
            def.tileSide,
            0.74 * glowBoost
          );
        }

        // West (-X)
        if (shouldRenderFace(b, getBlock(blocks, x - 1, y, z))) {
          const yTop = b === BlockId.Water && nTop === BlockId.Air ? 0.88 : 1;
          pushFace(
            acc,
            [x, y, z],
            [x, y, z + 1],
            [x, y + yTop, z + 1],
            [x, y + yTop, z],
            [-1, 0, 0],
            def.tileSide,
            0.74 * glowBoost
          );
        }
      }
    }
  }

  return {
    opaqueGeo: toBufferGeometry(opaque),
    translucentGeo: toBufferGeometry(trans),
  };
}

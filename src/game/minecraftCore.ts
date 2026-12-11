export const MC_WORLD_SIZE_X = 40;
export const MC_WORLD_SIZE_Y = 32;
export const MC_WORLD_SIZE_Z = 40;
export const MC_MIN_X = -20;
export const MC_MAX_X = 19;
export const MC_MIN_Z = -20;
export const MC_MAX_Z = 19;
export const MC_SEA_LEVEL = 7;

export const enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Cobblestone = 4,
  OakLog = 5,
  OakPlanks = 6,
  Leaves = 7,
  Sand = 8,
  Water = 9,
  Glass = 10,
  Bricks = 11,
  CoalOre = 12,
  IronOre = 13,
  GoldOre = 14,
  DiamondOre = 15,
  DiamondBlock = 16,
  GoldBlock = 17,
  CraftingTable = 18,
  Furnace = 19,
  Chest = 20,
  Glowstone = 21,
  TNT = 22,
  Obsidian = 23,
  Bedrock = 24,
  Snow = 25,
  WoolWhite = 26,
  WoolRed = 27,
  WoolCyan = 28,
  WoolYellow = 29,
  WoolGreen = 30,
}

export type BlockCategory = 'all' | 'nature' | 'building' | 'ores' | 'decor';

export interface BlockDefinition {
  id: BlockId;
  key: string;
  label: string;
  category: Exclude<BlockCategory, 'all'>;
  solid: boolean;
  translucent: boolean;
  breakable: boolean;
  hardness: number; // seconds-ish feel
  // Tile indices in 16x16 atlas
  tileTop: number;
  tileSide: number;
  tileBottom: number;
  accentHex: string;
}

// Tile IDs in our 16x16 atlas (0..255)
export const enum AtlasTile {
  GrassTop = 0,
  GrassSide = 1,
  Dirt = 2,
  Stone = 3,
  Cobblestone = 4,
  OakLogSide = 5,
  OakLogTop = 6,
  OakPlanks = 7,
  Leaves = 8,
  Sand = 9,
  Water = 10,
  Glass = 11,
  Bricks = 12,
  CoalOre = 13,
  IronOre = 14,
  GoldOre = 15,
  DiamondOre = 16,
  DiamondBlock = 17,
  GoldBlock = 18,
  CraftingTop = 19,
  CraftingSide = 20,
  FurnaceFront = 21,
  FurnaceSide = 22,
  ChestFront = 23,
  ChestTop = 24,
  Glowstone = 25,
  TntSide = 26,
  TntTop = 27,
  Obsidian = 28,
  Bedrock = 29,
  Snow = 30,
  WoolWhite = 31,
  WoolRed = 32,
  WoolCyan = 33,
  WoolYellow = 34,
  WoolGreen = 35,
}

export const BLOCK_DEFS: Record<BlockId, BlockDefinition> = {
  [BlockId.Air]: {
    id: BlockId.Air,
    key: 'air',
    label: 'Air',
    category: 'nature',
    solid: false,
    translucent: true,
    breakable: false,
    hardness: 0,
    tileTop: 0,
    tileSide: 0,
    tileBottom: 0,
    accentHex: '#000000',
  },
  [BlockId.Grass]: {
    id: BlockId.Grass,
    key: 'grass',
    label: 'Grass Block',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.25,
    tileTop: AtlasTile.GrassTop,
    tileSide: AtlasTile.GrassSide,
    tileBottom: AtlasTile.Dirt,
    accentHex: '#59B444',
  },
  [BlockId.Dirt]: {
    id: BlockId.Dirt,
    key: 'dirt',
    label: 'Dirt',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.22,
    tileTop: AtlasTile.Dirt,
    tileSide: AtlasTile.Dirt,
    tileBottom: AtlasTile.Dirt,
    accentHex: '#8B5A3C',
  },
  [BlockId.Stone]: {
    id: BlockId.Stone,
    key: 'stone',
    label: 'Stone',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.45,
    tileTop: AtlasTile.Stone,
    tileSide: AtlasTile.Stone,
    tileBottom: AtlasTile.Stone,
    accentHex: '#7D828A',
  },
  [BlockId.Cobblestone]: {
    id: BlockId.Cobblestone,
    key: 'cobble',
    label: 'Cobblestone',
    category: 'building',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.45,
    tileTop: AtlasTile.Cobblestone,
    tileSide: AtlasTile.Cobblestone,
    tileBottom: AtlasTile.Cobblestone,
    accentHex: '#6E747E',
  },
  [BlockId.OakLog]: {
    id: BlockId.OakLog,
    key: 'oak_log',
    label: 'Oak Log',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.35,
    tileTop: AtlasTile.OakLogTop,
    tileSide: AtlasTile.OakLogSide,
    tileBottom: AtlasTile.OakLogTop,
    accentHex: '#704E2E',
  },
  [BlockId.OakPlanks]: {
    id: BlockId.OakPlanks,
    key: 'oak_planks',
    label: 'Oak Planks',
    category: 'building',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.3,
    tileTop: AtlasTile.OakPlanks,
    tileSide: AtlasTile.OakPlanks,
    tileBottom: AtlasTile.OakPlanks,
    accentHex: '#B88B56',
  },
  [BlockId.Leaves]: {
    id: BlockId.Leaves,
    key: 'leaves',
    label: 'Oak Leaves',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.14,
    tileTop: AtlasTile.Leaves,
    tileSide: AtlasTile.Leaves,
    tileBottom: AtlasTile.Leaves,
    accentHex: '#3A8E34',
  },
  [BlockId.Sand]: {
    id: BlockId.Sand,
    key: 'sand',
    label: 'Sand',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.Sand,
    tileSide: AtlasTile.Sand,
    tileBottom: AtlasTile.Sand,
    accentHex: '#E5D399',
  },
  [BlockId.Water]: {
    id: BlockId.Water,
    key: 'water',
    label: 'Water',
    category: 'nature',
    solid: false,
    translucent: true,
    breakable: false,
    hardness: 0.2,
    tileTop: AtlasTile.Water,
    tileSide: AtlasTile.Water,
    tileBottom: AtlasTile.Water,
    accentHex: '#2589F5',
  },
  [BlockId.Glass]: {
    id: BlockId.Glass,
    key: 'glass',
    label: 'Glass',
    category: 'building',
    solid: true,
    translucent: true,
    breakable: true,
    hardness: 0.16,
    tileTop: AtlasTile.Glass,
    tileSide: AtlasTile.Glass,
    tileBottom: AtlasTile.Glass,
    accentHex: '#AEEBFF',
  },
  [BlockId.Bricks]: {
    id: BlockId.Bricks,
    key: 'bricks',
    label: 'Bricks',
    category: 'building',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.45,
    tileTop: AtlasTile.Bricks,
    tileSide: AtlasTile.Bricks,
    tileBottom: AtlasTile.Bricks,
    accentHex: '#B1513F',
  },
  [BlockId.CoalOre]: {
    id: BlockId.CoalOre,
    key: 'coal_ore',
    label: 'Coal Ore',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.48,
    tileTop: AtlasTile.CoalOre,
    tileSide: AtlasTile.CoalOre,
    tileBottom: AtlasTile.CoalOre,
    accentHex: '#2C2F36',
  },
  [BlockId.IronOre]: {
    id: BlockId.IronOre,
    key: 'iron_ore',
    label: 'Iron Ore',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.52,
    tileTop: AtlasTile.IronOre,
    tileSide: AtlasTile.IronOre,
    tileBottom: AtlasTile.IronOre,
    accentHex: '#D8B498',
  },
  [BlockId.GoldOre]: {
    id: BlockId.GoldOre,
    key: 'gold_ore',
    label: 'Gold Ore',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.55,
    tileTop: AtlasTile.GoldOre,
    tileSide: AtlasTile.GoldOre,
    tileBottom: AtlasTile.GoldOre,
    accentHex: '#F7C927',
  },
  [BlockId.DiamondOre]: {
    id: BlockId.DiamondOre,
    key: 'diamond_ore',
    label: 'Diamond Ore',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.65,
    tileTop: AtlasTile.DiamondOre,
    tileSide: AtlasTile.DiamondOre,
    tileBottom: AtlasTile.DiamondOre,
    accentHex: '#28E5F2',
  },
  [BlockId.DiamondBlock]: {
    id: BlockId.DiamondBlock,
    key: 'diamond_block',
    label: 'Diamond Block',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.6,
    tileTop: AtlasTile.DiamondBlock,
    tileSide: AtlasTile.DiamondBlock,
    tileBottom: AtlasTile.DiamondBlock,
    accentHex: '#46E8F6',
  },
  [BlockId.GoldBlock]: {
    id: BlockId.GoldBlock,
    key: 'gold_block',
    label: 'Gold Block',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.55,
    tileTop: AtlasTile.GoldBlock,
    tileSide: AtlasTile.GoldBlock,
    tileBottom: AtlasTile.GoldBlock,
    accentHex: '#FAD12C',
  },
  [BlockId.CraftingTable]: {
    id: BlockId.CraftingTable,
    key: 'crafting_table',
    label: 'Crafting Table',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.35,
    tileTop: AtlasTile.CraftingTop,
    tileSide: AtlasTile.CraftingSide,
    tileBottom: AtlasTile.OakPlanks,
    accentHex: '#9E6D3B',
  },
  [BlockId.Furnace]: {
    id: BlockId.Furnace,
    key: 'furnace',
    label: 'Furnace',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.45,
    tileTop: AtlasTile.FurnaceSide,
    tileSide: AtlasTile.FurnaceFront,
    tileBottom: AtlasTile.Stone,
    accentHex: '#7A7F86',
  },
  [BlockId.Chest]: {
    id: BlockId.Chest,
    key: 'chest',
    label: 'Chest',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.35,
    tileTop: AtlasTile.ChestTop,
    tileSide: AtlasTile.ChestFront,
    tileBottom: AtlasTile.ChestTop,
    accentHex: '#B67A34',
  },
  [BlockId.Glowstone]: {
    id: BlockId.Glowstone,
    key: 'glowstone',
    label: 'Glowstone',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.25,
    tileTop: AtlasTile.Glowstone,
    tileSide: AtlasTile.Glowstone,
    tileBottom: AtlasTile.Glowstone,
    accentHex: '#FFE270',
  },
  [BlockId.TNT]: {
    id: BlockId.TNT,
    key: 'tnt',
    label: 'TNT',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.TntTop,
    tileSide: AtlasTile.TntSide,
    tileBottom: AtlasTile.TntTop,
    accentHex: '#E03D2D',
  },
  [BlockId.Obsidian]: {
    id: BlockId.Obsidian,
    key: 'obsidian',
    label: 'Obsidian',
    category: 'ores',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.85,
    tileTop: AtlasTile.Obsidian,
    tileSide: AtlasTile.Obsidian,
    tileBottom: AtlasTile.Obsidian,
    accentHex: '#2B1B42',
  },
  [BlockId.Bedrock]: {
    id: BlockId.Bedrock,
    key: 'bedrock',
    label: 'Bedrock',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: false,
    hardness: 99,
    tileTop: AtlasTile.Bedrock,
    tileSide: AtlasTile.Bedrock,
    tileBottom: AtlasTile.Bedrock,
    accentHex: '#3A3A40',
  },
  [BlockId.Snow]: {
    id: BlockId.Snow,
    key: 'snow',
    label: 'Snow Block',
    category: 'nature',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.18,
    tileTop: AtlasTile.Snow,
    tileSide: AtlasTile.Snow,
    tileBottom: AtlasTile.Snow,
    accentHex: '#F4FAFF',
  },
  [BlockId.WoolWhite]: {
    id: BlockId.WoolWhite,
    key: 'wool_white',
    label: 'White Wool',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.WoolWhite,
    tileSide: AtlasTile.WoolWhite,
    tileBottom: AtlasTile.WoolWhite,
    accentHex: '#F3F4F6',
  },
  [BlockId.WoolRed]: {
    id: BlockId.WoolRed,
    key: 'wool_red',
    label: 'Red Wool',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.WoolRed,
    tileSide: AtlasTile.WoolRed,
    tileBottom: AtlasTile.WoolRed,
    accentHex: '#DC3B33',
  },
  [BlockId.WoolCyan]: {
    id: BlockId.WoolCyan,
    key: 'wool_cyan',
    label: 'Cyan Wool',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.WoolCyan,
    tileSide: AtlasTile.WoolCyan,
    tileBottom: AtlasTile.WoolCyan,
    accentHex: '#12B8D4',
  },
  [BlockId.WoolYellow]: {
    id: BlockId.WoolYellow,
    key: 'wool_yellow',
    label: 'Yellow Wool',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.WoolYellow,
    tileSide: AtlasTile.WoolYellow,
    tileBottom: AtlasTile.WoolYellow,
    accentHex: '#F6C927',
  },
  [BlockId.WoolGreen]: {
    id: BlockId.WoolGreen,
    key: 'wool_green',
    label: 'Green Wool',
    category: 'decor',
    solid: true,
    translucent: false,
    breakable: true,
    hardness: 0.2,
    tileTop: AtlasTile.WoolGreen,
    tileSide: AtlasTile.WoolGreen,
    tileBottom: AtlasTile.WoolGreen,
    accentHex: '#35A847',
  },
};

export const INVENTORY_BLOCKS: BlockId[] = [
  BlockId.Grass,
  BlockId.Dirt,
  BlockId.Stone,
  BlockId.Cobblestone,
  BlockId.OakLog,
  BlockId.OakPlanks,
  BlockId.Leaves,
  BlockId.Sand,
  BlockId.Glass,
  BlockId.Bricks,
  BlockId.Snow,
  BlockId.CraftingTable,
  BlockId.Furnace,
  BlockId.Chest,
  BlockId.Glowstone,
  BlockId.TNT,
  BlockId.CoalOre,
  BlockId.IronOre,
  BlockId.GoldOre,
  BlockId.DiamondOre,
  BlockId.GoldBlock,
  BlockId.DiamondBlock,
  BlockId.Obsidian,
  BlockId.WoolWhite,
  BlockId.WoolRed,
  BlockId.WoolCyan,
  BlockId.WoolYellow,
  BlockId.WoolGreen,
];

export const DEFAULT_HOTBAR: BlockId[] = [
  BlockId.Grass,
  BlockId.Dirt,
  BlockId.OakPlanks,
  BlockId.Cobblestone,
  BlockId.Glass,
  BlockId.Bricks,
  BlockId.Glowstone,
  BlockId.TNT,
  BlockId.DiamondBlock,
];

export interface MinecraftEdit {
  x: number;
  y: number;
  z: number;
  blockId: number;
}

export function isInsideWorld(x: number, y: number, z: number): boolean {
  return (
    x >= MC_MIN_X &&
    x <= MC_MAX_X &&
    y >= 0 &&
    y < MC_WORLD_SIZE_Y &&
    z >= MC_MIN_Z &&
    z <= MC_MAX_Z
  );
}

export function blockIndex(x: number, y: number, z: number): number {
  const ix = x - MC_MIN_X;
  const iz = z - MC_MIN_Z;
  return (y * MC_WORLD_SIZE_Z + iz) * MC_WORLD_SIZE_X + ix;
}

export function getBlock(blocks: Uint8Array, x: number, y: number, z: number): BlockId {
  if (!isInsideWorld(x, y, z)) return BlockId.Air;
  return blocks[blockIndex(x, y, z)] as BlockId;
}

export function setBlock(blocks: Uint8Array, x: number, y: number, z: number, blockId: BlockId): void {
  if (!isInsideWorld(x, y, z)) return;
  blocks[blockIndex(x, y, z)] = blockId;
}

function hash2D(x: number, z: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(x0, z0, seed);
  const b = hash2D(x0 + 1, z0, seed);
  const c = hash2D(x0, z0 + 1, seed);
  const d = hash2D(x0 + 1, z0 + 1, seed);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function createRng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface MinecraftWorldData {
  blocks: Uint8Array;
  spawn: { x: number; y: number; z: number };
}

export function createMinecraftWorldData(seed: number): MinecraftWorldData {
  const blocks = new Uint8Array(MC_WORLD_SIZE_X * MC_WORLD_SIZE_Y * MC_WORLD_SIZE_Z);
  const rng = createRng(seed);
  const surfaceHeights = new Map<string, number>();

  for (let x = MC_MIN_X; x <= MC_MAX_X; x++) {
    for (let z = MC_MIN_Z; z <= MC_MAX_Z; z++) {
      const n1 = valueNoise2D(x * 0.085, z * 0.085, seed);
      const n2 = valueNoise2D(x * 0.19, z * 0.19, seed ^ 0x9e3779b9);
      const distCenter = Math.hypot(x, z);
      const centerPlateau = distCenter < 5 ? 0.55 : 0;
      const hill = n1 * 7.5 + n2 * 3.2 + centerPlateau;
      const rawH = Math.round(5 + hill);
      const h = Math.max(4, Math.min(16, rawH));
      surfaceHeights.set(`${x},${z}`, h);

      setBlock(blocks, x, 0, z, BlockId.Bedrock);

      for (let y = 1; y <= h; y++) {
        if (y < h - 2) {
          const oreRoll = hash2D(x * 31 + y, z * 17 - y, seed ^ 0x517cc1b7);
          if (y <= 4 && oreRoll > 0.965) {
            setBlock(blocks, x, y, z, BlockId.DiamondOre);
          } else if (y <= 7 && oreRoll > 0.935) {
            setBlock(blocks, x, y, z, BlockId.GoldOre);
          } else if (oreRoll > 0.89) {
            setBlock(blocks, x, y, z, BlockId.IronOre);
          } else if (oreRoll > 0.82) {
            setBlock(blocks, x, y, z, BlockId.CoalOre);
          } else {
            setBlock(blocks, x, y, z, BlockId.Stone);
          }
        } else if (y < h) {
          setBlock(blocks, x, y, z, h <= MC_SEA_LEVEL ? BlockId.Sand : BlockId.Dirt);
        } else {
          if (h <= MC_SEA_LEVEL) {
            setBlock(blocks, x, y, z, BlockId.Sand);
          } else if (h >= 14) {
            setBlock(blocks, x, y, z, BlockId.Snow);
          } else {
            setBlock(blocks, x, y, z, BlockId.Grass);
          }
        }
      }

      if (h < MC_SEA_LEVEL) {
        for (let y = h + 1; y <= MC_SEA_LEVEL; y++) {
          setBlock(blocks, x, y, z, BlockId.Water);
        }
      }
    }
  }

  // Place oak trees away from immediate spawn (0, 0)
  const treeSpots: { x: number; z: number }[] = [];
  for (let i = 0; i < 24; i++) {
    const tx = MC_MIN_X + 3 + Math.floor(rng() * (MC_WORLD_SIZE_X - 6));
    const tz = MC_MIN_Z + 3 + Math.floor(rng() * (MC_WORLD_SIZE_Z - 6));
    if (Math.hypot(tx, tz) < 4.5) continue;
    if (treeSpots.some((t) => Math.hypot(t.x - tx, t.z - tz) < 4.5)) continue;
    const h = surfaceHeights.get(`${tx},${tz}`) ?? 8;
    if (h <= MC_SEA_LEVEL || h >= 14) continue;
    if (getBlock(blocks, tx, h, tz) !== BlockId.Grass) continue;
    treeSpots.push({ x: tx, z: tz });

    const trunkH = 4 + (rng() > 0.55 ? 1 : 0);
    for (let y = h + 1; y <= h + trunkH; y++) {
      setBlock(blocks, tx, y, tz, BlockId.OakLog);
    }
    const topY = h + trunkH;
    for (let dy = -2; dy <= 1; dy++) {
      const radius = dy === 1 ? 1 : dy === 0 ? 2 : 2;
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          if (dx === 0 && dz === 0 && dy <= 0) continue;
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && rng() > 0.45) {
            continue;
          }
          const lx = tx + dx;
          const ly = topY + dy;
          const lz = tz + dz;
          if (isInsideWorld(lx, ly, lz) && getBlock(blocks, lx, ly, lz) === BlockId.Air) {
            setBlock(blocks, lx, ly, lz, BlockId.Leaves);
          }
        }
      }
    }
  }

  // Build a friendly starter crafting outpost near spawn (x: 3..6, z: -2..1)
  const baseH = surfaceHeights.get('4,0') ?? 9;
  for (let px = 2; px <= 6; px++) {
    for (let pz = -2; pz <= 2; pz++) {
      setBlock(blocks, px, baseH, pz, BlockId.OakPlanks);
      for (let y = baseH + 1; y <= baseH + 5; y++) {
        setBlock(blocks, px, y, pz, BlockId.Air);
      }
    }
  }
  setBlock(blocks, 3, baseH + 1, 0, BlockId.CraftingTable);
  setBlock(blocks, 4, baseH + 1, 0, BlockId.Furnace);
  setBlock(blocks, 5, baseH + 1, 0, BlockId.Chest);
  setBlock(blocks, 2, baseH + 1, -2, BlockId.OakLog);
  setBlock(blocks, 2, baseH + 2, -2, BlockId.Glowstone);
  setBlock(blocks, 6, baseH + 1, 2, BlockId.OakLog);
  setBlock(blocks, 6, baseH + 2, 2, BlockId.Glowstone);

  // Determine clear spawn at (0, spawnY, 0)
  let spawnY = (surfaceHeights.get('0,0') ?? 10) + 1;
  while (
    spawnY < MC_WORLD_SIZE_Y - 3 &&
    getBlock(blocks, 0, spawnY, 0) !== BlockId.Air
  ) {
    spawnY++;
  }

  return {
    blocks,
    spawn: { x: 0.5, y: spawnY + 0.1, z: 0.5 },
  };
}

export function applyWorldEdit(blocks: Uint8Array, edit: MinecraftEdit): MinecraftEdit[] {
  const applied: MinecraftEdit[] = [];
  if (!isInsideWorld(edit.x, edit.y, edit.z)) return applied;
  if (edit.y === 0) return applied; // bedrock is unbreakable

  setBlock(blocks, edit.x, edit.y, edit.z, edit.blockId as BlockId);
  applied.push(edit);
  return applied;
}

export function computeTntExplosionEdits(
  blocks: Uint8Array,
  cx: number,
  cy: number,
  cz: number
): MinecraftEdit[] {
  const edits: MinecraftEdit[] = [];
  const r = 2;
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx * dx + dy * dy + dz * dz > 5) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        const nz = cz + dz;
        if (!isInsideWorld(nx, ny, nz) || ny === 0) continue;
        const existing = getBlock(blocks, nx, ny, nz);
        if (existing !== BlockId.Air && existing !== BlockId.Obsidian) {
          edits.push({ x: nx, y: ny, z: nz, blockId: BlockId.Air });
        }
      }
    }
  }
  return edits;
}

export interface VoxelHit {
  hitX: number;
  hitY: number;
  hitZ: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  blockId: BlockId;
}

// Fast 3D DDA voxel raycaster
export function raycastVoxel(
  blocks: Uint8Array,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist = 6.2
): VoxelHit | null {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return null;
  dx /= len;
  dy /= len;
  dz /= len;

  let x = Math.floor(ox);
  let y = Math.floor(oy);
  let z = Math.floor(oz);

  const stepX = dx >= 0 ? 1 : -1;
  const stepY = dy >= 0 ? 1 : -1;
  const stepZ = dz >= 0 ? 1 : -1;

  const tDeltaX = dx === 0 ? 1e9 : Math.abs(1 / dx);
  const tDeltaY = dy === 0 ? 1e9 : Math.abs(1 / dy);
  const tDeltaZ = dz === 0 ? 1e9 : Math.abs(1 / dz);

  let tMaxX = dx === 0 ? 1e9 : ((stepX > 0 ? x + 1 - ox : ox - x) * tDeltaX);
  let tMaxY = dy === 0 ? 1e9 : ((stepY > 0 ? y + 1 - oy : oy - y) * tDeltaY);
  let tMaxZ = dz === 0 ? 1e9 : ((stepZ > 0 ? z + 1 - oz : oz - z) * tDeltaZ);

  let prevX = x;
  let prevY = y;
  let prevZ = z;
  let dist = 0;

  while (dist <= maxDist) {
    const b = getBlock(blocks, x, y, z);
    if (b !== BlockId.Air && b !== BlockId.Water) {
      return {
        hitX: x,
        hitY: y,
        hitZ: z,
        prevX,
        prevY,
        prevZ,
        blockId: b,
      };
    }

    prevX = x;
    prevY = y;
    prevZ = z;

    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        dist = tMaxX;
        tMaxX += tDeltaX;
        x += stepX;
      } else {
        dist = tMaxZ;
        tMaxZ += tDeltaZ;
        z += stepZ;
      }
    } else {
      if (tMaxY < tMaxZ) {
        dist = tMaxY;
        tMaxY += tDeltaY;
        y += stepY;
      } else {
        dist = tMaxZ;
        tMaxZ += tDeltaZ;
        z += stepZ;
      }
    }
  }
  return null;
}

export function isBlockSolidAt(
  blocks: Uint8Array,
  x: number,
  y: number,
  z: number
): boolean {
  const b = getBlock(blocks, x, y, z);
  return BLOCK_DEFS[b]?.solid ?? false;
}

export type MonopolyTokenId =
  | 'hat'
  | 'bed'
  | 'chess'
  | 'car'
  | 'ship'
  | 'crown'
  | 'rocket'
  | 'paw';

export const MONOPOLY_TOKENS: {
  id: MonopolyTokenId;
  labelAz: string;
  labelTr: string;
  labelEn: string;
}[] = [
  { id: 'hat', labelAz: 'Papaq', labelTr: 'Şapka', labelEn: 'Hat' },
  { id: 'bed', labelAz: 'Yataq', labelTr: 'Yatak', labelEn: 'Bed' },
  { id: 'chess', labelAz: 'Şahmat', labelTr: 'Satranç', labelEn: 'Chess' },
  { id: 'car', labelAz: 'Maşın', labelTr: 'Araba', labelEn: 'Car' },
  { id: 'ship', labelAz: 'Gəmi', labelTr: 'Gemi', labelEn: 'Ship' },
  { id: 'crown', labelAz: 'Tac', labelTr: 'Taç', labelEn: 'Crown' },
  { id: 'rocket', labelAz: 'Raket', labelTr: 'Roket', labelEn: 'Rocket' },
  { id: 'paw', labelAz: 'Pəncə', labelTr: 'Pati', labelEn: 'Paw' },
];

export type MonopolyMapId =
  | 'city'
  | 'foothill'
  | 'snow'
  | 'desert'
  | 'coast'
  | 'volcano';

export const MONOPOLY_MAPS: {
  id: MonopolyMapId;
  labelAz: string;
  labelTr: string;
  labelEn: string;
  swatch: string;
  accent: string;
}[] = [
  { id: 'city', labelAz: 'Şəhər Mərkəzi', labelTr: 'Şehir Merkezi', labelEn: 'City Center', swatch: '#3B82F6', accent: '#FDE047' },
  { id: 'foothill', labelAz: 'Dağ Ətəyi', labelTr: 'Dağ Eteği', labelEn: 'Mountain Valley', swatch: '#16A34A', accent: '#86EFAC' },
  { id: 'snow', labelAz: 'Qarlı Dağ', labelTr: 'Karlı Dağ', labelEn: 'Snowy Peaks', swatch: '#0EA5E9', accent: '#E0F2FE' },
  { id: 'desert', labelAz: 'Səhra', labelTr: 'Çöl', labelEn: 'Desert Dunes', swatch: '#D97706', accent: '#FDE68A' },
  { id: 'coast', labelAz: 'Sahil', labelTr: 'Sahil', labelEn: 'Coastal Island', swatch: '#06B6D4', accent: '#99F6E4' },
  { id: 'volcano', labelAz: 'Vulkan', labelTr: 'Volkan', labelEn: 'Volcanic Peak', swatch: '#DC2626', accent: '#FDBA74' },
];

export const MONOPOLY_COLORS: string[] = [
  '#EF4444', // Red
  '#2563EB', // Blue
  '#16A34A', // Green
  '#EAB308', // Gold
  '#9333EA', // Purple
  '#F97316', // Orange
  '#06B6D4', // Cyan
  '#EC4899', // Pink
];

export const MONOPOLY_STARTING_CASH_OPTIONS = [3000, 5000, 7500, 10000] as const;

export const BOARD_SIDE_COUNT = 11; // 11x11 outer perimeter
export const BOARD_SIZE = 40; // indices 0..39

export type MonopolyBuildingType = 'house' | 'villa' | 'tower';
export type MonopolyMarketTier = 'mini_market' | 'supermarket' | 'mall';
export type MonopolyPerkId = 'center' | 'market' | 'police';

export const MONOPOLY_BUILDING_ORDER: MonopolyBuildingType[] = ['house', 'villa', 'tower'];
export const MONOPOLY_MARKET_ORDER: MonopolyMarketTier[] = ['mini_market', 'supermarket', 'mall'];
export const MONOPOLY_PERK_ORDER: MonopolyPerkId[] = ['center', 'market', 'police'];

export type MonopolyTileKind =
  | 'start'
  | 'plot'
  | 'market'
  | 'swap'
  | 'move_step'
  | 'jail'
  | 'parking'
  | 'goto_jail';

export const MARKET_JUMPER_STEP_PRICE = 50;
export const MARKET_TELEPORT_PRICE = 450;
export const MARKET_TRAP_PRICE = 250;
export const BEAR_TRAP_FINE = 200;

export interface MonopolyTile {
  index: number;
  kind: MonopolyTileKind;
  name: string;
  stepDelta?: number; // For the 7 random move tiles (+3, +4, +5, -3, -4, -5)
  districtColor?: string;
}

const DISTRICT_COLORS = [
  '#D97706',
  '#0284C7',
  '#DB2777',
  '#EA580C',
  '#DC2626',
  '#16A34A',
  '#7C3AED',
  '#0D9488',
];

export interface MonopolyPropertyState {
  ownerId: string;
  category?: 'building' | 'market';
  buildingType: MonopolyBuildingType;
  marketTier?: MonopolyMarketTier;
  perks: MonopolyPerkId[];
  totalValue: number;
  stayFee: number;
}

export interface MonopolyBuildOffer {
  tileIndex: number;
  step: 'TYPE' | 'PERKS';
  typePrices: Record<MonopolyBuildingType, number>;
  perkPrices: Record<MonopolyPerkId, number>;
  selectedType: MonopolyBuildingType | null;
  selectedPerks: MonopolyPerkId[];
}

export interface MonopolyMarketOffer {
  tileIndex: number;
  prices: Record<MonopolyMarketTier, number>;
  fees: Record<MonopolyMarketTier, number>;
}

export interface MonopolyRivalOffer {
  tileIndex: number;
  ownerId: string;
  ownerName: string;
  ownerColor: string;
  buildingType: MonopolyBuildingType;
  perks: MonopolyPerkId[];
  stayFee: number;
  buyoutPrice: number; // totalValue * 1.10
}

export interface MonopolyMarketShopOffer {
  tileIndex: number;
  ownerId: string;
  ownerName: string;
  ownerColor: string;
  isOwnMarket: boolean;
  stepPrice: number;
  teleportPrice: number;
  trapPrice: number;
}

export interface MonopolySwapTarget {
  id: string;
  name: string;
  color: string;
  token: MonopolyTokenId;
  pos: number;
  inJail: boolean;
}

export interface MonopolySwapOffer {
  tileIndex: number;
  targets: MonopolySwapTarget[];
}

export interface MonopolyMoveSegment {
  fromPos: number;
  toPos: number;
  steps: number;
  kind: 'dice' | 'bonus' | 'jail' | 'teleport' | 'swap';
}

export interface MonopolyMoveAnim {
  seq: number;
  playerId: string;
  fromPos: number;
  toPos: number;
  steps: number; // signed (+ forward, - backward)
  kind: 'dice' | 'bonus' | 'jail' | 'teleport' | 'swap';
  segments?: MonopolyMoveSegment[];
  swapWith?: {
    playerId: string;
    fromPos: number;
    toPos: number;
  };
}

export interface MonopolyPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  token: MonopolyTokenId;
  cash: number;
  pos: number;
  inJail: boolean;
  jailTurns: number;
  traps: number;
  bankrupt: boolean;
  isBot: boolean;
  isHost: boolean;
}

export interface MonopolyEvent {
  id: number;
  actorId: string;
  kind:
    | 'roll'
    | 'build'
    | 'buyout'
    | 'stay'
    | 'step'
    | 'jail'
    | 'parking'
    | 'start'
    | 'bankrupt'
    | 'win';
  text: string;
  amount?: number;
  tileIndex?: number;
}

export type MonopolyTurnStep =
  | 'ROLL'
  | 'BUILD_OFFER'
  | 'MARKET_OFFER'
  | 'MARKET_SHOP'
  | 'TELEPORT_PICK'
  | 'SWAP_OFFER'
  | 'RIVAL_OFFER'
  | 'END_TURN';

export interface MonopolyState {
  phase: 'LOBBY' | 'PLAYING' | 'FINISHED';
  mapId: MonopolyMapId;
  startingCash: number;
  maxPlayers: number;
  tiles: MonopolyTile[];
  players: MonopolyPlayer[];
  properties: Record<number, MonopolyPropertyState>;
  traps: Record<number, string>; // tileIndex -> playerId who placed bear trap
  turnIndex: number;
  turnStep: MonopolyTurnStep;
  buildOffer: MonopolyBuildOffer | null;
  marketOffer: MonopolyMarketOffer | null;
  marketShop: MonopolyMarketShopOffer | null;
  swapOffer: MonopolySwapOffer | null;
  rivalOffer: MonopolyRivalOffer | null;
  lastDice: [number, number] | null;
  rollCount: number;
  doublesStreak: number;
  freeParkingPot: number;
  moveSeq: number;
  lastMove: MonopolyMoveAnim | null;
  eventSeq: number;
  lastEvent: MonopolyEvent | null;
  winnerId: string | null;
}

export const VALID_MONOPOLY_TOKENS = new Set<string>(MONOPOLY_TOKENS.map((t) => t.id));
export const VALID_MONOPOLY_MAPS = new Set<string>(MONOPOLY_MAPS.map((m) => m.id));

export function sanitizeMonopolyToken(
  raw: unknown,
  fallback: MonopolyTokenId = 'hat'
): MonopolyTokenId {
  if (typeof raw === 'string' && VALID_MONOPOLY_TOKENS.has(raw)) {
    return raw as MonopolyTokenId;
  }
  return fallback;
}

export function sanitizeMonopolyMap(
  raw: unknown,
  fallback: MonopolyMapId = 'city'
): MonopolyMapId {
  if (typeof raw === 'string' && VALID_MONOPOLY_MAPS.has(raw)) {
    return raw as MonopolyMapId;
  }
  return fallback;
}

export function pickRandomMonopolyMap(rng: () => number = Math.random): MonopolyMapId {
  const idx = Math.floor(rng() * MONOPOLY_MAPS.length);
  return MONOPOLY_MAPS[Math.max(0, Math.min(MONOPOLY_MAPS.length - 1, idx))].id;
}

export function sanitizeMonopolyColor(
  raw: unknown,
  fallback: string = MONOPOLY_COLORS[0]
): string {
  if (typeof raw === 'string' && /^#[0-9A-Fa-f]{6}$/.test(raw)) {
    return raw;
  }
  return fallback;
}

export function sanitizeStartingCash(raw: unknown): number {
  const n = typeof raw === 'number' ? Math.round(raw) : Number(raw);
  if (n === 3000 || n === 5000 || n === 7500 || n === 10000) return n;
  return 5000;
}

export function sanitizeMaxPlayers(raw: unknown): number {
  const n = typeof raw === 'number' ? Math.round(raw) : Number(raw);
  if (n >= 2 && n <= 4) return n;
  return 4;
}

export function generateMonopolyBoardTiles(rng: () => number = Math.random): MonopolyTile[] {
  const cornerIndices = new Set([0, 10, 20, 30]);
  const candidates: number[] = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (!cornerIndices.has(i)) candidates.push(i);
  }

  // Shuffle candidate positions and pick EXACTLY 7 random forward/backward tiles
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const stepDeltasPool = [3, 4, 5, -3, -4, -5, rng() < 0.5 ? 3 : -3];
  const stepMap = new Map<number, number>();
  for (let i = 0; i < 7; i++) {
    const idx = candidates[i];
    stepMap.set(idx, stepDeltasPool[i]);
  }
  // Pick EXACTLY 2 random Market tiles and 2 random Swap tiles from remaining plot candidates
  const marketSet = new Set<number>([candidates[7], candidates[8]]);
  const swapSet = new Set<number>([candidates[9], candidates[10]]);

  const tiles: MonopolyTile[] = [];
  let plotCounter = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (i === 0) {
      tiles.push({ index: i, kind: 'start', name: 'START' });
    } else if (i === 10) {
      tiles.push({ index: i, kind: 'jail', name: 'HƏBS' });
    } else if (i === 20) {
      tiles.push({ index: i, kind: 'parking', name: 'PARK' });
    } else if (i === 30) {
      tiles.push({ index: i, kind: 'goto_jail', name: 'HƏBSƏ' });
    } else if (stepMap.has(i)) {
      const delta = stepMap.get(i)!;
      tiles.push({
        index: i,
        kind: 'move_step',
        name: delta > 0 ? `+${delta}` : `${delta}`,
        stepDelta: delta,
      });
    } else if (marketSet.has(i)) {
      tiles.push({
        index: i,
        kind: 'market',
        name: 'MARKET',
      });
    } else if (swapSet.has(i)) {
      tiles.push({
        index: i,
        kind: 'swap',
        name: 'DƏYİŞ',
      });
    } else {
      const districtColor = DISTRICT_COLORS[Math.floor(plotCounter / 4) % DISTRICT_COLORS.length];
      plotCounter += 1;
      tiles.push({
        index: i,
        kind: 'plot',
        name: '',
        districtColor,
      });
    }
  }
  return tiles;
}

/**
 * Returns normalized 2D board grid coordinates (row, col in 0..10) counter-clockwise
 * starting at bottom-right (10, 10) = START.
 */
export function getTileGridCoords(index: number): {
  row: number;
  col: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
} {
  const i = ((index % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  if (i === 0) return { row: 10, col: 10, side: 'corner' };
  if (i < 10) return { row: 10, col: 10 - i, side: 'bottom' };
  if (i === 10) return { row: 10, col: 0, side: 'corner' };
  if (i < 20) return { row: 10 - (i - 10), col: 0, side: 'left' };
  if (i === 20) return { row: 0, col: 0, side: 'corner' };
  if (i < 30) return { row: 0, col: i - 20, side: 'top' };
  if (i === 30) return { row: 0, col: 10, side: 'corner' };
  return { row: i - 30, col: 10, side: 'right' };
}

function randomStep50(min: number, max: number, rng: () => number): number {
  const steps = Math.floor((max - min) / 50) + 1;
  return min + Math.floor(rng() * steps) * 50;
}

export function createBuildOffer(tileIndex: number, rng: () => number = Math.random): MonopolyBuildOffer {
  // House < Villa < Tower with randomized pricing every time a player lands
  const housePrice = randomStep50(350, 650, rng);
  const villaPrice = randomStep50(850, 1350, rng);
  const towerPrice = randomStep50(1600, 2350, rng);

  const centerPrice = randomStep50(450, 750, rng);
  const marketPrice = randomStep50(250, 450, rng);
  const policePrice = randomStep50(300, 550, rng);

  return {
    tileIndex,
    step: 'TYPE',
    typePrices: {
      house: housePrice,
      villa: villaPrice,
      tower: towerPrice,
    },
    perkPrices: {
      center: centerPrice,
      market: marketPrice,
      police: policePrice,
    },
    selectedType: null,
    selectedPerks: [],
  };
}

export function createMarketOffer(
  tileIndex: number,
  rng: () => number = Math.random
): MonopolyMarketOffer {
  const miniPrice = randomStep50(400, 600, rng);
  const superPrice = randomStep50(900, 1250, rng);
  const mallPrice = randomStep50(1700, 2300, rng);

  return {
    tileIndex,
    prices: {
      mini_market: miniPrice,
      supermarket: superPrice,
      mall: mallPrice,
    },
    fees: {
      mini_market: Math.round((miniPrice * 0.22) / 10) * 10,
      supermarket: Math.round((superPrice * 0.24) / 10) * 10,
      mall: Math.round((mallPrice * 0.26) / 10) * 10,
    },
  };
}

export function computeOfferTotal(offer: MonopolyBuildOffer): number {
  if (!offer.selectedType) return 0;
  let total = offer.typePrices[offer.selectedType];
  for (const perk of offer.selectedPerks) {
    total += offer.perkPrices[perk];
  }
  return total;
}

export function computeStayFee(totalValue: number, perkCount: number): number {
  // Staying is always much cheaper than buying (10% above full price to buy out)
  const rate = 0.14 + perkCount * 0.03;
  return Math.max(60, Math.round((totalValue * rate) / 10) * 10);
}

export function computeBuyoutPrice(totalValue: number): number {
  // +10% extra to take ownership from current owner
  return Math.round((totalValue * 1.1) / 10) * 10;
}

export function createMonopolyState(
  players: {
    id: string;
    name: string;
    avatarId?: string;
    color: string;
    token: MonopolyTokenId;
    isBot: boolean;
    isHost: boolean;
  }[],
  startingCash = 5000,
  maxPlayers = 4,
  phase: 'LOBBY' | 'PLAYING' = 'PLAYING',
  mapId: MonopolyMapId = 'city',
  rng: () => number = Math.random
): MonopolyState {
  const cash = sanitizeStartingCash(startingCash);
  return {
    phase,
    mapId: sanitizeMonopolyMap(mapId),
    startingCash: cash,
    maxPlayers: sanitizeMaxPlayers(maxPlayers),
    tiles: generateMonopolyBoardTiles(rng),
    players: players.map((p, i) => ({
      id: p.id,
      name: p.name.trim().slice(0, 20) || `P${i + 1}`,
      avatarId: p.avatarId ?? 'crown',
      color: sanitizeMonopolyColor(p.color, MONOPOLY_COLORS[i % MONOPOLY_COLORS.length]),
      token: sanitizeMonopolyToken(p.token, MONOPOLY_TOKENS[i % MONOPOLY_TOKENS.length].id),
      cash,
      pos: 0,
      inJail: false,
      jailTurns: 0,
      traps: 0,
      bankrupt: false,
      isBot: p.isBot,
      isHost: p.isHost,
    })),
    properties: {},
    traps: {},
    turnIndex: 0,
    turnStep: 'ROLL',
    buildOffer: null,
    marketOffer: null,
    marketShop: null,
    swapOffer: null,
    rivalOffer: null,
    lastDice: null,
    rollCount: 0,
    doublesStreak: 0,
    freeParkingPot: 0,
    moveSeq: 0,
    lastMove: null,
    eventSeq: 0,
    lastEvent: null,
    winnerId: null,
  };
}

function cloneState(state: MonopolyState): MonopolyState {
  const properties: Record<number, MonopolyPropertyState> = {};
  for (const [k, v] of Object.entries(state.properties)) {
    properties[Number(k)] = {
      ownerId: v.ownerId,
      category: v.category,
      buildingType: v.buildingType,
      marketTier: v.marketTier,
      perks: [...v.perks],
      totalValue: v.totalValue,
      stayFee: v.stayFee,
    };
  }
  return {
    ...state,
    tiles: state.tiles,
    players: state.players.map((p) => ({ ...p })),
    properties,
    traps: { ...(state.traps ?? {}) },
    buildOffer: state.buildOffer
      ? {
          ...state.buildOffer,
          typePrices: { ...state.buildOffer.typePrices },
          perkPrices: { ...state.buildOffer.perkPrices },
          selectedPerks: [...state.buildOffer.selectedPerks],
        }
      : null,
    marketOffer: state.marketOffer
      ? {
          ...state.marketOffer,
          prices: { ...state.marketOffer.prices },
          fees: { ...state.marketOffer.fees },
        }
      : null,
    marketShop: state.marketShop ? { ...state.marketShop } : null,
    swapOffer: state.swapOffer
      ? {
          tileIndex: state.swapOffer.tileIndex,
          targets: state.swapOffer.targets.map((tg) => ({ ...tg })),
        }
      : null,
    rivalOffer: state.rivalOffer
      ? { ...state.rivalOffer, perks: [...state.rivalOffer.perks] }
      : null,
    lastDice: state.lastDice ? [state.lastDice[0], state.lastDice[1]] : null,
    lastMove: state.lastMove
      ? {
          ...state.lastMove,
          segments: state.lastMove.segments ? state.lastMove.segments.map((seg) => ({ ...seg })) : undefined,
          swapWith: state.lastMove.swapWith ? { ...state.lastMove.swapWith } : undefined,
        }
      : null,
    lastEvent: state.lastEvent ? { ...state.lastEvent } : null,
  };
}

function pushEvent(
  s: MonopolyState,
  actorId: string,
  kind: MonopolyEvent['kind'],
  text: string,
  extra?: { amount?: number; tileIndex?: number }
) {
  s.eventSeq += 1;
  s.lastEvent = {
    id: s.eventSeq,
    actorId,
    kind,
    text,
    ...extra,
  };
}

function recordMove(
  s: MonopolyState,
  playerId: string,
  fromPos: number,
  toPos: number,
  steps: number,
  kind: MonopolyMoveAnim['kind'],
  appendSegment = false
) {
  if (appendSegment && s.lastMove && s.lastMove.playerId === playerId) {
    const prevSegs = s.lastMove.segments ?? [
      {
        fromPos: s.lastMove.fromPos,
        toPos: s.lastMove.toPos,
        steps: s.lastMove.steps,
        kind: s.lastMove.kind,
      },
    ];
    s.lastMove = {
      ...s.lastMove,
      toPos,
      segments: [...prevSegs, { fromPos, toPos, steps, kind }],
    };
    return;
  }
  s.moveSeq += 1;
  s.lastMove = {
    seq: s.moveSeq,
    playerId,
    fromPos,
    toPos,
    steps,
    kind,
    segments: [{ fromPos, toPos, steps, kind }],
  };
}

function eliminateIfBankrupt(s: MonopolyState, player: MonopolyPlayer) {
  if (player.cash >= 0 || player.bankrupt) return;
  player.bankrupt = true;
  player.cash = 0;
  for (const key of Object.keys(s.properties)) {
    const idx = Number(key);
    if (s.properties[idx]?.ownerId === player.id) {
      delete s.properties[idx];
    }
  }
  pushEvent(s, player.id, 'bankrupt', `${player.name} müflis oldu!`);

  const alive = s.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    s.phase = 'FINISHED';
    s.winnerId = alive[0].id;
    pushEvent(s, alive[0].id, 'win', `${alive[0].name} qalib gəldi!`);
  }
}

export function getActiveMonopolyPlayer(state: MonopolyState): MonopolyPlayer | null {
  if (state.players.length === 0) return null;
  return state.players[state.turnIndex % state.players.length] ?? null;
}

function resolveLandingTile(
  s: MonopolyState,
  player: MonopolyPlayer,
  tileIndex: number,
  rng: () => number,
  allowStepChain: boolean
) {
  const tile = s.tiles[tileIndex];
  if (!tile) {
    s.turnStep = 'END_TURN';
    return;
  }

  // Check if another player placed a Bear Trap (Ayı Qapanı) on this tile!
  const trapOwnerId = s.traps?.[tileIndex];
  if (trapOwnerId && trapOwnerId !== player.id) {
    delete s.traps[tileIndex];
    const trapOwner = s.players.find((p) => p.id === trapOwnerId && !p.bankrupt) ?? null;
    player.cash -= BEAR_TRAP_FINE;
    const paid = Math.min(BEAR_TRAP_FINE, Math.max(0, BEAR_TRAP_FINE + player.cash));
    if (trapOwner) trapOwner.cash += paid;
    const prev = player.pos;
    player.pos = 10;
    player.inJail = true;
    player.jailTurns = 0;
    s.doublesStreak = 0;
    recordMove(s, player.id, prev, 10, 0, 'jail', true);
    pushEvent(
      s,
      player.id,
      'jail',
      trapOwner
        ? `${player.name}: Ayı qapanı! → ${trapOwner.name} (-$${paid})`
        : `${player.name}: Ayı qapanı! (-$${paid})`,
      { amount: -paid, tileIndex: 10 }
    );
    eliminateIfBankrupt(s, player);
    s.turnStep = 'END_TURN';
    return;
  }

  if (tile.kind === 'start') {
    player.cash += 300;
    pushEvent(s, player.id, 'start', `${player.name}: START (+$300)`, { amount: 300, tileIndex });
    s.turnStep = 'END_TURN';
    return;
  }

  if (tile.kind === 'parking') {
    if (s.freeParkingPot > 0) {
      const pot = s.freeParkingPot;
      s.freeParkingPot = 0;
      player.cash += pot;
      pushEvent(s, player.id, 'parking', `${player.name}: +$${pot}`, { amount: pot, tileIndex });
    } else {
      pushEvent(s, player.id, 'parking', `${player.name}: Parkinq`, { tileIndex });
    }
    s.turnStep = 'END_TURN';
    return;
  }

  if (tile.kind === 'goto_jail') {
    const prev = player.pos;
    player.pos = 10;
    player.inJail = true;
    player.jailTurns = 0;
    s.doublesStreak = 0;
    recordMove(s, player.id, prev, 10, 0, 'jail', true);
    pushEvent(s, player.id, 'jail', `${player.name}: Həbsxana!`, { tileIndex: 10 });
    s.turnStep = 'END_TURN';
    return;
  }

  if (tile.kind === 'jail') {
    pushEvent(s, player.id, 'jail', `${player.name}: Həbsxana`, { tileIndex });
    s.turnStep = 'END_TURN';
    return;
  }

  // Random +3/+4/+5 / -3/-4/-5 step tiles (exactly 7 per board)
  if (tile.kind === 'move_step' && allowStepChain && tile.stepDelta) {
    const delta = tile.stepDelta;
    const prevPos = player.pos;
    const nextPos = ((prevPos + delta) % BOARD_SIZE + BOARD_SIZE) % BOARD_SIZE;
    player.pos = nextPos;
    if (delta > 0 && prevPos + delta >= BOARD_SIZE) {
      player.cash += 300;
    }
    recordMove(s, player.id, prevPos, nextPos, delta, 'bonus', true);
    pushEvent(
      s,
      player.id,
      'step',
      `${player.name}: ${delta > 0 ? `+${delta}` : delta}!`,
      { tileIndex: nextPos }
    );
    resolveLandingTile(s, player, nextPos, rng, false);
    return;
  }

  // Swap tile (2 per board: pick any other player and swap places!)
  if (tile.kind === 'swap') {
    const targets: MonopolySwapTarget[] = s.players
      .filter((p) => p.id !== player.id && !p.bankrupt)
      .map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        token: p.token,
        pos: p.pos,
        inJail: p.inJail,
      }));
    if (targets.length === 0) {
      s.turnStep = 'END_TURN';
      return;
    }
    s.swapOffer = { tileIndex, targets };
    s.turnStep = 'SWAP_OFFER';
    pushEvent(s, player.id, 'step', `${player.name}: Yer dəyiş!`, { tileIndex });
    return;
  }

  // Market tile (2 per board: Buy Mini/Super/AVM, or enter Market Shop for Jumper / Teleport / Trap!)
  if (tile.kind === 'market') {
    const existing = s.properties[tileIndex];
    if (!existing) {
      const offer = createMarketOffer(tileIndex, rng);
      if (player.cash >= offer.prices.mini_market) {
        s.marketOffer = offer;
        s.turnStep = 'MARKET_OFFER';
        pushEvent(s, player.id, 'roll', `${player.name}: Market`, { tileIndex });
      } else {
        pushEvent(s, player.id, 'roll', `${player.name}: Market`, { tileIndex });
        s.turnStep = 'END_TURN';
      }
      return;
    }

    if (existing.ownerId === player.id) {
      s.marketShop = {
        tileIndex,
        ownerId: player.id,
        ownerName: player.name,
        ownerColor: player.color,
        isOwnMarket: true,
        stepPrice: MARKET_JUMPER_STEP_PRICE,
        teleportPrice: MARKET_TELEPORT_PRICE,
        trapPrice: MARKET_TRAP_PRICE,
      };
      s.turnStep = 'MARKET_SHOP';
      pushEvent(s, player.id, 'roll', `${player.name}: Market mağaza`, { tileIndex });
      return;
    }

    const owner = s.players.find((p) => p.id === existing.ownerId && !p.bankrupt) ?? null;
    if (!owner) {
      s.turnStep = 'END_TURN';
      return;
    }

    const fee = existing.stayFee;
    player.cash -= fee;
    const actualPaid = Math.min(fee, Math.max(0, fee + player.cash));
    owner.cash += actualPaid;
    pushEvent(
      s,
      player.id,
      'stay',
      `${player.name} → ${owner.name}: -$${actualPaid} (Market)`,
      { amount: -actualPaid, tileIndex }
    );
    eliminateIfBankrupt(s, player);
    if (player.bankrupt || s.phase !== 'PLAYING') {
      s.turnStep = 'END_TURN';
      return;
    }
    s.marketShop = {
      tileIndex,
      ownerId: owner.id,
      ownerName: owner.name,
      ownerColor: owner.color,
      isOwnMarket: false,
      stepPrice: MARKET_JUMPER_STEP_PRICE,
      teleportPrice: MARKET_TELEPORT_PRICE,
      trapPrice: MARKET_TRAP_PRICE,
    };
    s.turnStep = 'MARKET_SHOP';
    return;
  }

  // Buildable plot
  const prop = s.properties[tileIndex];
  if (!prop) {
    const offer = createBuildOffer(tileIndex, rng);
    if (player.cash >= offer.typePrices.house) {
      s.buildOffer = offer;
      s.turnStep = 'BUILD_OFFER';
      pushEvent(s, player.id, 'roll', `${player.name}: #${tileIndex + 1}`, { tileIndex });
    } else {
      pushEvent(s, player.id, 'roll', `${player.name}: #${tileIndex + 1}`, { tileIndex });
      s.turnStep = 'END_TURN';
    }
    return;
  }

  if (prop.ownerId === player.id) {
    pushEvent(s, player.id, 'roll', `${player.name}: #${tileIndex + 1}`, { tileIndex });
    s.turnStep = 'END_TURN';
    return;
  }

  const owner = s.players.find((p) => p.id === prop.ownerId && !p.bankrupt) ?? null;
  if (!owner) {
    s.turnStep = 'END_TURN';
    return;
  }

  const buyoutPrice = computeBuyoutPrice(prop.totalValue);
  s.rivalOffer = {
    tileIndex,
    ownerId: owner.id,
    ownerName: owner.name,
    ownerColor: owner.color,
    buildingType: prop.buildingType,
    perks: [...prop.perks],
    stayFee: prop.stayFee,
    buyoutPrice,
  };
  s.turnStep = 'RIVAL_OFFER';
  pushEvent(s, player.id, 'roll', `${player.name} → ${owner.name}`, { tileIndex });
}

export function payMonopolyJailFine(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'ROLL') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId || !active.inJail || active.cash < 150) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  player.cash -= 150;
  player.inJail = false;
  player.jailTurns = 0;
  s.freeParkingPot += 150;
  pushEvent(s, player.id, 'jail', `${player.name}: -$150`, { amount: -150 });
  return s;
}

export function rollMonopolyDice(
  state: MonopolyState,
  playerId: string,
  rng: () => number = Math.random
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'ROLL') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId || active.bankrupt) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const d1 = Math.floor(rng() * 6) + 1;
  const d2 = Math.floor(rng() * 6) + 1;
  const total = d1 + d2;
  const isDouble = d1 === d2;

  s.lastDice = [d1, d2];
  s.rollCount += 1;

  if (player.inJail) {
    if (isDouble) {
      player.inJail = false;
      player.jailTurns = 0;
      pushEvent(s, player.id, 'jail', `${player.name}: Qoşa!`);
    } else {
      player.jailTurns += 1;
      if (player.jailTurns >= 2) {
        player.inJail = false;
        player.jailTurns = 0;
        player.cash -= 150;
        s.freeParkingPot += 150;
        eliminateIfBankrupt(s, player);
        if (player.bankrupt) {
          s.turnStep = 'END_TURN';
          return s;
        }
      } else {
        pushEvent(s, player.id, 'jail', `${player.name}: Həbsxana`);
        s.turnStep = 'END_TURN';
        return s;
      }
    }
  }

  if (isDouble) {
    s.doublesStreak += 1;
    if (s.doublesStreak >= 3) {
      const prev = player.pos;
      player.pos = 10;
      player.inJail = true;
      player.jailTurns = 0;
      s.doublesStreak = 0;
      recordMove(s, player.id, prev, 10, 0, 'jail');
      pushEvent(s, player.id, 'jail', `${player.name}: 3× qoşa → Həbs!`, { tileIndex: 10 });
      s.turnStep = 'END_TURN';
      return s;
    }
  } else {
    s.doublesStreak = 0;
  }

  const prevPos = player.pos;
  const nextPos = (prevPos + total) % BOARD_SIZE;
  player.pos = nextPos;
  recordMove(s, player.id, prevPos, nextPos, total, 'dice');

  if (prevPos + total >= BOARD_SIZE && nextPos !== 0) {
    player.cash += 300;
  }

  resolveLandingTile(s, player, nextPos, rng, true);
  return s;
}

export function selectMonopolyBuildingType(
  state: MonopolyState,
  playerId: string,
  buildingType: MonopolyBuildingType
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'BUILD_OFFER' || !state.buildOffer) return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;
  const cost = state.buildOffer.typePrices[buildingType];
  if (active.cash < cost) return null;

  const s = cloneState(state);
  if (!s.buildOffer) return null;
  s.buildOffer.selectedType = buildingType;
  s.buildOffer.selectedPerks = [];
  s.buildOffer.step = 'PERKS';
  return s;
}

export function toggleMonopolyBuildingPerk(
  state: MonopolyState,
  playerId: string,
  perkId: MonopolyPerkId
): MonopolyState | null {
  if (
    state.phase !== 'PLAYING' ||
    state.turnStep !== 'BUILD_OFFER' ||
    !state.buildOffer ||
    state.buildOffer.step !== 'PERKS' ||
    !state.buildOffer.selectedType
  ) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  const offer = s.buildOffer!;
  const existingIdx = offer.selectedPerks.indexOf(perkId);
  if (existingIdx >= 0) {
    offer.selectedPerks.splice(existingIdx, 1);
  } else {
    // Allow multi-selecting any combination of location criteria
    const nextTotal = computeOfferTotal(offer) + offer.perkPrices[perkId];
    if (active.cash < nextTotal) return null;
    offer.selectedPerks.push(perkId);
  }
  return s;
}

export function confirmMonopolyBuild(state: MonopolyState, playerId: string): MonopolyState | null {
  if (
    state.phase !== 'PLAYING' ||
    state.turnStep !== 'BUILD_OFFER' ||
    !state.buildOffer ||
    !state.buildOffer.selectedType
  ) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const totalCost = computeOfferTotal(state.buildOffer);
  if (active.cash < totalCost) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const offer = s.buildOffer!;
  player.cash -= totalCost;
  s.properties[offer.tileIndex] = {
    ownerId: player.id,
    buildingType: offer.selectedType!,
    perks: [...offer.selectedPerks],
    totalValue: totalCost,
    stayFee: computeStayFee(totalCost, offer.selectedPerks.length),
  };
  s.buildOffer = null;
  s.turnStep = 'END_TURN';
  pushEvent(s, player.id, 'build', `${player.name}: -$${totalCost}`, {
    amount: -totalCost,
    tileIndex: offer.tileIndex,
  });
  return s;
}

export function skipMonopolyBuild(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'BUILD_OFFER') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  s.buildOffer = null;
  s.turnStep = 'END_TURN';
  return s;
}

export function resolveMonopolyRivalChoice(
  state: MonopolyState,
  playerId: string,
  choice: 'stay' | 'buyout'
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'RIVAL_OFFER' || !state.rivalOffer) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const offer = s.rivalOffer!;
  const prop = s.properties[offer.tileIndex];
  const owner = s.players.find((p) => p.id === offer.ownerId && !p.bankrupt) ?? null;

  if (!prop || !owner) {
    s.rivalOffer = null;
    s.turnStep = 'END_TURN';
    return s;
  }

  if (choice === 'buyout') {
    if (player.cash < offer.buyoutPrice) return null;
    player.cash -= offer.buyoutPrice;
    owner.cash += offer.buyoutPrice;
    prop.ownerId = player.id;
    prop.totalValue = offer.buyoutPrice;
    prop.stayFee = computeStayFee(offer.buyoutPrice, prop.perks.length);
    pushEvent(
      s,
      player.id,
      'buyout',
      `${player.name} → ${owner.name}: +10% ($${offer.buyoutPrice})`,
      { amount: -offer.buyoutPrice, tileIndex: offer.tileIndex }
    );
  } else {
    const fee = offer.stayFee;
    player.cash -= fee;
    const actualPaid = Math.min(fee, Math.max(0, fee + player.cash));
    owner.cash += actualPaid;
    pushEvent(
      s,
      player.id,
      'stay',
      `${player.name} → ${owner.name}: -$${actualPaid}`,
      { amount: -actualPaid, tileIndex: offer.tileIndex }
    );
    eliminateIfBankrupt(s, player);
  }

  s.rivalOffer = null;
  s.turnStep = 'END_TURN';
  return s;
}

export function endMonopolyTurn(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'END_TURN') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];

  if (
    s.lastDice &&
    s.lastDice[0] === s.lastDice[1] &&
    s.doublesStreak > 0 &&
    !player.inJail &&
    !player.bankrupt
  ) {
    s.turnStep = 'ROLL';
    pushEvent(s, player.id, 'roll', `${player.name}: Qoşa!`);
    return s;
  }

  const count = s.players.length;
  for (let i = 1; i <= count; i++) {
    const nextIdx = (s.turnIndex + i) % count;
    if (!s.players[nextIdx].bankrupt) {
      s.turnIndex = nextIdx;
      break;
    }
  }
  s.turnStep = 'ROLL';
  s.buildOffer = null;
  s.marketOffer = null;
  s.marketShop = null;
  s.swapOffer = null;
  s.rivalOffer = null;
  s.doublesStreak = 0;
  return s;
}

export function buyMonopolyMarket(
  state: MonopolyState,
  playerId: string,
  tier: MonopolyMarketTier
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'MARKET_OFFER' || !state.marketOffer) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;
  const cost = state.marketOffer.prices[tier];
  const fee = state.marketOffer.fees[tier];
  if (active.cash < cost) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const offer = s.marketOffer!;
  player.cash -= cost;
  s.properties[offer.tileIndex] = {
    ownerId: player.id,
    category: 'market',
    buildingType: 'house',
    marketTier: tier,
    perks: [],
    totalValue: cost,
    stayFee: fee,
  };
  s.marketOffer = null;
  s.turnStep = 'END_TURN';
  pushEvent(s, player.id, 'build', `${player.name}: -$${cost} (Market)`, {
    amount: -cost,
    tileIndex: offer.tileIndex,
  });
  return s;
}

export function skipMonopolyMarket(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'MARKET_OFFER') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  s.marketOffer = null;
  s.turnStep = 'END_TURN';
  return s;
}

function payMarketShopCost(
  s: MonopolyState,
  buyer: MonopolyPlayer,
  shop: MonopolyMarketShopOffer,
  cost: number
): boolean {
  if (buyer.cash < cost) return false;
  buyer.cash -= cost;
  if (!shop.isOwnMarket) {
    const owner = s.players.find((p) => p.id === shop.ownerId && !p.bankrupt) ?? null;
    if (owner) owner.cash += cost;
  }
  // If buyer owns the market, money is simply deducted/removed from buyer!
  return true;
}

export function buyMonopolyJumper(
  state: MonopolyState,
  playerId: string,
  direction: 1 | -1,
  steps: number,
  rng: () => number = Math.random
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'MARKET_SHOP' || !state.marketShop) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;
  const clampedSteps = Math.max(1, Math.min(12, Math.round(steps)));
  const cost = clampedSteps * state.marketShop.stepPrice;
  if (active.cash < cost) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const shop = s.marketShop!;
  if (!payMarketShopCost(s, player, shop, cost)) return null;

  const prevPos = player.pos;
  const signedSteps = direction === 1 ? clampedSteps : -clampedSteps;
  const nextPos = ((prevPos + signedSteps) % BOARD_SIZE + BOARD_SIZE) % BOARD_SIZE;
  player.pos = nextPos;
  if (direction === 1 && prevPos + clampedSteps >= BOARD_SIZE) {
    player.cash += 300;
  }
  recordMove(s, player.id, prevPos, nextPos, signedSteps, 'bonus');
  pushEvent(
    s,
    player.id,
    'step',
    `${player.name}: Jumper ${signedSteps > 0 ? `+${signedSteps}` : signedSteps} (-$${cost})`,
    { amount: -cost, tileIndex: nextPos }
  );
  s.marketShop = null;
  resolveLandingTile(s, player, nextPos, rng, false);
  return s;
}

export function buyMonopolyTeleport(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'MARKET_SHOP' || !state.marketShop) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;
  const cost = state.marketShop.teleportPrice;
  if (active.cash < cost) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const shop = s.marketShop!;
  if (!payMarketShopCost(s, player, shop, cost)) return null;

  s.marketShop = null;
  s.turnStep = 'TELEPORT_PICK';
  pushEvent(s, player.id, 'step', `${player.name}: Işınlanma (-$${cost})`, { amount: -cost });
  return s;
}

export function executeMonopolyTeleport(
  state: MonopolyState,
  playerId: string,
  targetTileIndex: number,
  rng: () => number = Math.random
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'TELEPORT_PICK') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;
  const idx = Math.floor(targetTileIndex);
  if (idx < 0 || idx >= BOARD_SIZE || idx === active.pos) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const prevPos = player.pos;
  player.pos = idx;
  player.inJail = false;
  player.jailTurns = 0;
  recordMove(s, player.id, prevPos, idx, 0, 'teleport');
  pushEvent(s, player.id, 'step', `${player.name}: Işınlandı → #${idx + 1}`, { tileIndex: idx });
  resolveLandingTile(s, player, idx, rng, false);
  return s;
}

export function buyMonopolyTrap(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'MARKET_SHOP' || !state.marketShop) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;
  const cost = state.marketShop.trapPrice;
  if (active.cash < cost) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  const shop = s.marketShop!;
  if (!payMarketShopCost(s, player, shop, cost)) return null;

  player.traps = (player.traps ?? 0) + 1;
  pushEvent(s, player.id, 'build', `${player.name}: Ayı qapanı (-$${cost})`, { amount: -cost });
  return s;
}

export function placeMonopolyTrap(
  state: MonopolyState,
  playerId: string,
  tileIndex: number
): MonopolyState | null {
  if (state.phase !== 'PLAYING') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId || (active.traps ?? 0) <= 0) return null;
  const idx = Math.floor(tileIndex);
  const tile = state.tiles[idx];
  if (!tile || tile.kind === 'start' || tile.kind === 'jail' || tile.kind === 'goto_jail') {
    return null;
  }
  if (state.traps?.[idx]) return null;

  const s = cloneState(state);
  const player = s.players[s.turnIndex % s.players.length];
  player.traps = Math.max(0, (player.traps ?? 0) - 1);
  s.traps[idx] = player.id;
  pushEvent(s, player.id, 'build', `${player.name}: Ayı qapanı → #${idx + 1}`, { tileIndex: idx });
  return s;
}

export function skipMonopolyMarketShop(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'MARKET_SHOP') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  s.marketShop = null;
  s.turnStep = 'END_TURN';
  return s;
}

export function resolveMonopolySwap(
  state: MonopolyState,
  playerId: string,
  targetPlayerId: string
): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'SWAP_OFFER' || !state.swapOffer) {
    return null;
  }
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId || targetPlayerId === playerId) return null;

  const s = cloneState(state);
  const me = s.players[s.turnIndex % s.players.length];
  const other = s.players.find((p) => p.id === targetPlayerId && !p.bankrupt) ?? null;
  if (!other) return null;

  const myOldPos = me.pos;
  const otherOldPos = other.pos;
  const myOldJail = me.inJail;
  const otherOldJail = other.inJail;

  me.pos = otherOldPos;
  other.pos = myOldPos;
  me.inJail = otherOldJail;
  other.inJail = myOldJail;
  me.jailTurns = 0;
  other.jailTurns = 0;

  s.moveSeq += 1;
  s.lastMove = {
    seq: s.moveSeq,
    playerId: me.id,
    fromPos: myOldPos,
    toPos: otherOldPos,
    steps: 0,
    kind: 'swap',
    segments: [{ fromPos: myOldPos, toPos: otherOldPos, steps: 0, kind: 'swap' }],
    swapWith: {
      playerId: other.id,
      fromPos: otherOldPos,
      toPos: myOldPos,
    },
  };
  s.swapOffer = null;
  s.turnStep = 'END_TURN';
  pushEvent(s, me.id, 'step', `${me.name} ⇄ ${other.name}!`, { tileIndex: me.pos });
  return s;
}

export function skipMonopolySwap(state: MonopolyState, playerId: string): MonopolyState | null {
  if (state.phase !== 'PLAYING' || state.turnStep !== 'SWAP_OFFER') return null;
  const active = getActiveMonopolyPlayer(state);
  if (!active || active.id !== playerId) return null;

  const s = cloneState(state);
  s.swapOffer = null;
  s.turnStep = 'END_TURN';
  return s;
}

export type MonopolyBotAction =
  | { type: 'PAY_JAIL' }
  | { type: 'ROLL' }
  | { type: 'SELECT_TYPE'; buildingType: MonopolyBuildingType }
  | { type: 'TOGGLE_PERK'; perkId: MonopolyPerkId }
  | { type: 'CONFIRM_BUILD' }
  | { type: 'SKIP_BUILD' }
  | { type: 'BUY_MARKET'; tier: MonopolyMarketTier }
  | { type: 'SKIP_MARKET' }
  | { type: 'BUY_JUMPER'; direction: 1 | -1; steps: number }
  | { type: 'BUY_TELEPORT' }
  | { type: 'EXECUTE_TELEPORT'; tileIndex: number }
  | { type: 'BUY_TRAP' }
  | { type: 'SKIP_MARKET_SHOP' }
  | { type: 'SWAP_PLAYER'; targetPlayerId: string }
  | { type: 'SKIP_SWAP' }
  | { type: 'RIVAL_CHOICE'; choice: 'stay' | 'buyout' }
  | { type: 'END_TURN' };

export function computeMonopolyBotAction(state: MonopolyState): MonopolyBotAction | null {
  if (state.phase !== 'PLAYING') return null;
  const bot = getActiveMonopolyPlayer(state);
  if (!bot || !bot.isBot || bot.bankrupt) return null;

  if (state.turnStep === 'ROLL') {
    if (bot.inJail && bot.cash >= 600) return { type: 'PAY_JAIL' };
    return { type: 'ROLL' };
  }

  if (state.turnStep === 'MARKET_OFFER' && state.marketOffer) {
    const mo = state.marketOffer;
    if (bot.cash >= mo.prices.mall + 900 && Math.random() < 0.4) {
      return { type: 'BUY_MARKET', tier: 'mall' };
    }
    if (bot.cash >= mo.prices.supermarket + 500 && Math.random() < 0.65) {
      return { type: 'BUY_MARKET', tier: 'supermarket' };
    }
    if (bot.cash >= mo.prices.mini_market + 200) {
      return { type: 'BUY_MARKET', tier: 'mini_market' };
    }
    return { type: 'SKIP_MARKET' };
  }

  if (state.turnStep === 'MARKET_SHOP' && state.marketShop) {
    const shop = state.marketShop;
    if (bot.cash >= shop.trapPrice + 700 && (bot.traps ?? 0) < 2 && Math.random() < 0.35) {
      return { type: 'BUY_TRAP' };
    }
    if (bot.cash >= shop.stepPrice * 3 + 600 && Math.random() < 0.3) {
      return { type: 'BUY_JUMPER', direction: 1, steps: 2 + Math.floor(Math.random() * 3) };
    }
    if (bot.cash >= shop.teleportPrice + 900 && Math.random() < 0.15) {
      return { type: 'BUY_TELEPORT' };
    }
    return { type: 'SKIP_MARKET_SHOP' };
  }

  if (state.turnStep === 'TELEPORT_PICK') {
    const emptyPlots = state.tiles.filter(
      (t) => t.kind === 'plot' && !state.properties[t.index] && t.index !== bot.pos
    );
    const chosen = emptyPlots[Math.floor(Math.random() * emptyPlots.length)] ?? state.tiles[0];
    return { type: 'EXECUTE_TELEPORT', tileIndex: chosen.index === bot.pos ? (chosen.index + 1) % BOARD_SIZE : chosen.index };
  }

  if (state.turnStep === 'SWAP_OFFER' && state.swapOffer) {
    const targets = state.swapOffer.targets;
    if (targets.length === 0) return { type: 'SKIP_SWAP' };
    const pick = targets[Math.floor(Math.random() * targets.length)];
    return { type: 'SWAP_PLAYER', targetPlayerId: pick.id };
  }

  if (state.turnStep === 'BUILD_OFFER' && state.buildOffer) {
    const offer = state.buildOffer;
    if (offer.step === 'TYPE') {
      if (bot.cash >= offer.typePrices.tower + 900 && Math.random() < 0.45) {
        return { type: 'SELECT_TYPE', buildingType: 'tower' };
      }
      if (bot.cash >= offer.typePrices.villa + 500 && Math.random() < 0.65) {
        return { type: 'SELECT_TYPE', buildingType: 'villa' };
      }
      if (bot.cash >= offer.typePrices.house + 200) {
        return { type: 'SELECT_TYPE', buildingType: 'house' };
      }
      return { type: 'SKIP_BUILD' };
    }
    // Step PERKS: pick 1-2 affordable criteria sometimes, then confirm
    if (offer.selectedPerks.length < 2) {
      for (const perkId of MONOPOLY_PERK_ORDER) {
        if (offer.selectedPerks.includes(perkId)) continue;
        const nextTotal = computeOfferTotal(offer) + offer.perkPrices[perkId];
        if (bot.cash >= nextTotal + 700 && Math.random() < 0.4) {
          return { type: 'TOGGLE_PERK', perkId };
        }
      }
    }
    return { type: 'CONFIRM_BUILD' };
  }

  if (state.turnStep === 'RIVAL_OFFER' && state.rivalOffer) {
    const ro = state.rivalOffer;
    if (bot.cash >= ro.buyoutPrice + 600 && Math.random() < 0.42) {
      return { type: 'RIVAL_CHOICE', choice: 'buyout' };
    }
    return { type: 'RIVAL_CHOICE', choice: 'stay' };
  }

  if (state.turnStep === 'END_TURN') {
    return { type: 'END_TURN' };
  }

  return null;
}

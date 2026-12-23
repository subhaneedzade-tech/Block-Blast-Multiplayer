import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOARD_SIDE_COUNT,
  BOARD_SIZE,
  type MonopolyBuildingType,
  type MonopolyMapId,
  type MonopolyMarketTier,
  type MonopolyMoveSegment,
  type MonopolyPerkId,
  type MonopolyState,
  type MonopolyTokenId,
  getTileGridCoords,
} from '../game/monopolyCore';

interface MonopolyBoard3DProps {
  state: MonopolyState;
  mapId: MonopolyMapId;
  activePlayerId: string | null;
  pickMode?: 'teleport' | 'trap' | null;
  onTileClick?: (tileIndex: number) => void;
  onAnimBusyChange?: (busy: boolean) => void;
  onHopTick?: () => void;
  onDiceLand?: () => void;
}

const TILE_PITCH = 1.5;
const BOARD_HALF = ((BOARD_SIDE_COUNT - 1) * TILE_PITCH) / 2;
const TILE_TOP_Y = 0.34;

// Dedicated 3D Prison / Həbsxana placed visibly in open space beside the Jail corner (tile 10)
const PRISON_WORLD_X = -11.9;
const PRISON_WORLD_Z = 4.8;
const PRISON_FLOOR_Y = 0.05;

function isNearPrison(x: number, z: number, pad = 4.9): boolean {
  return Math.hypot(x - PRISON_WORLD_X, z - PRISON_WORLD_Z) < pad;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

function gridToWorld(row: number, col: number, out: THREE.Vector3): THREE.Vector3 {
  out.set(col * TILE_PITCH - BOARD_HALF, TILE_TOP_Y, row * TILE_PITCH - BOARD_HALF);
  return out;
}

function tileCenterWorld(tileIndex: number, out: THREE.Vector3): THREE.Vector3 {
  const { row, col } = getTileGridCoords(tileIndex);
  return gridToWorld(row, col, out);
}

function nearestAngle(current: number, target: number): number {
  let diff = ((target - current) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff;
}

function buildTokenMesh(token: MonopolyTokenId, hexColor: string): THREE.Group {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({
    color: hexColor,
    roughness: 0.24,
    metalness: 0.32,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#F5F0E1',
    roughness: 0.38,
    metalness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.52,
    metalness: 0.28,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F5B800',
    roughness: 0.22,
    metalness: 0.82,
  });

  // Heavy beveled base pedestal
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 20), darkMat);
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 10, 24), mainMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  g.add(ring);

  switch (token) {
    case 'hat': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.43, 0.07, 22), mainMat);
      brim.position.y = 0.18;
      brim.castShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.1, 22), trimMat);
      band.position.y = 0.26;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.24, 0.48, 22), mainMat);
      crown.position.y = 0.54;
      crown.castShadow = true;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.055, 22), goldMat);
      top.position.y = 0.8;
      g.add(brim, band, crown, top);
      break;
    }
    case 'bed': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.68), darkMat);
      frame.position.y = 0.2;
      frame.castShadow = true;
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.08), darkMat);
      headboard.position.set(0, 0.38, -0.3);
      headboard.castShadow = true;
      const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.07), darkMat);
      footboard.position.set(0, 0.27, 0.3);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.56), trimMat);
      mattress.position.set(0, 0.32, 0);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.36), mainMat);
      blanket.position.set(0, 0.35, 0.09);
      blanket.castShadow = true;
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.15), trimMat);
      p1.position.set(-0.11, 0.4, -0.17);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.15), trimMat);
      p2.position.set(0.11, 0.4, -0.17);
      g.add(frame, headboard, footboard, mattress, blanket, p1, p2);
      break;
    }
    case 'chess': {
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.28, 0.0),
        new THREE.Vector2(0.26, 0.09),
        new THREE.Vector2(0.15, 0.25),
        new THREE.Vector2(0.13, 0.48),
        new THREE.Vector2(0.22, 0.54),
        new THREE.Vector2(0.14, 0.61),
        new THREE.Vector2(0.21, 0.78),
        new THREE.Vector2(0.07, 0.84),
        new THREE.Vector2(0.0, 0.84),
      ];
      const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mainMat);
      lathe.position.y = 0.12;
      lathe.castShadow = true;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 10, 20), goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.64;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), goldMat);
      orb.position.y = 1.02;
      g.add(lathe, collar, orb);
      break;
    }
    case 'car': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.72), mainMat);
      body.position.y = 0.26;
      body.castShadow = true;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.38), mainMat);
      cabin.position.set(0, 0.44, -0.02);
      cabin.castShadow = true;
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#7DD3FC',
        roughness: 0.1,
        metalness: 0.65,
      });
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.41), glassMat);
      wind.position.set(0, 0.44, -0.02);
      const wheelGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.09, 16);
      const wheelPos: [number, number, number][] = [
        [-0.23, 0.19, 0.2],
        [0.23, 0.19, 0.2],
        [-0.23, 0.19, -0.2],
        [0.23, 0.19, -0.2],
      ];
      for (const [wx, wy, wz] of wheelPos) {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, wy, wz);
        g.add(w);
      }
      const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), goldMat);
      l1.position.set(-0.14, 0.28, 0.36);
      const l2 = l1.clone();
      l2.position.x = 0.14;
      g.add(body, cabin, wind, l1, l2);
      break;
    }
    case 'ship': {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.34, 0.66, 6), mainMat);
      hull.rotation.z = Math.PI / 2;
      hull.rotation.y = Math.PI / 2;
      hull.scale.set(0.65, 1, 1);
      hull.position.y = 0.24;
      hull.castShadow = true;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.24), trimMat);
      deck.position.set(0, 0.36, 0.08);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.72, 10), darkMat);
      mast.position.set(0, 0.66, -0.04);
      mast.castShadow = true;
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.32), trimMat);
      sail.position.set(0.03, 0.72, -0.11);
      sail.rotation.y = 0.22;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.2), goldMat);
      flag.position.set(0, 0.98, 0.04);
      g.add(hull, deck, mast, sail, flag);
      break;
    }
    case 'crown': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.26, 0.28, 18), mainMat);
      band.position.y = 0.26;
      band.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.044, 10, 22), goldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.18;
      g.add(band, rim);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.32, 8), goldMat);
        spike.position.set(Math.cos(ang) * 0.24, 0.52, Math.sin(ang) * 0.24);
        spike.castShadow = true;
        const gem = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), mainMat);
        gem.position.set(Math.cos(ang) * 0.24, 0.68, Math.sin(ang) * 0.24);
        g.add(spike, gem);
      }
      break;
    }
    case 'rocket': {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.56, 18), mainMat);
      tube.position.y = 0.42;
      tube.castShadow = true;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 18), trimMat);
      nose.position.y = 0.84;
      nose.castShadow = true;
      const win = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), goldMat);
      win.position.set(0, 0.5, 0.15);
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.18), darkMat);
        fin.position.set(Math.cos(ang) * 0.23, 0.24, Math.sin(ang) * 0.23);
        fin.rotation.y = -ang + Math.PI / 2;
        g.add(fin);
      }
      g.add(tube, nose, win);
      break;
    }
    case 'paw': {
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), mainMat);
      palm.scale.set(1.06, 0.78, 0.92);
      palm.position.set(0, 0.33, 0.04);
      palm.castShadow = true;
      g.add(palm);
      const toes: [number, number, number][] = [
        [-0.19, 0.58, 0],
        [-0.07, 0.66, -0.02],
        [0.07, 0.66, -0.02],
        [0.19, 0.58, 0],
      ];
      for (const [tx, ty, tz] of toes) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), mainMat);
        toe.scale.set(0.92, 1.08, 0.82);
        toe.position.set(tx, ty, tz);
        toe.castShadow = true;
        g.add(toe);
      }
      break;
    }
  }

  return g;
}

function build3DProperty(
  buildingType: MonopolyBuildingType,
  perks: MonopolyPerkId[],
  ownerColor: string
): THREE.Group {
  const g = new THREE.Group();
  const ownerMat = new THREE.MeshStandardMaterial({
    color: ownerColor,
    roughness: 0.32,
    metalness: 0.24,
  });
  const wallWarm = new THREE.MeshStandardMaterial({ color: '#EFE5D1', roughness: 0.72 });
  const slateMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.55, metalness: 0.2 });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    emissive: '#F59E0B',
    emissiveIntensity: 0.55,
    roughness: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F5B800', roughness: 0.26, metalness: 0.72 });

  // Vivid owner-colored raised lot border pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 1.26), ownerMat);
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  pad.castShadow = true;
  g.add(pad);

  // Small owner flag on rear corner so ownership reads clearly from any angle
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.78, 8), goldMat);
  pole.position.set(-0.5, 0.44, -0.5);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.03), ownerMat);
  flag.position.set(-0.37, 0.74, -0.5);
  g.add(pole, flag);

  if (buildingType === 'house') {
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.04, 1.1),
      new THREE.MeshStandardMaterial({ color: '#4D9421', roughness: 0.92 })
    );
    lawn.position.y = 0.095;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.6), wallWarm);
    walls.position.set(-0.04, 0.36, -0.05);
    walls.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.58, 0.42, 4),
      new THREE.MeshStandardMaterial({ color: '#C2410C', roughness: 0.72 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-0.04, 0.82, -0.05);
    roof.castShadow = true;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.25, 0.04),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85 })
    );
    door.position.set(-0.04, 0.23, 0.26);
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.03), winMat);
    w1.position.set(-0.22, 0.39, 0.26);
    const w2 = w1.clone();
    w2.position.x = 0.14;
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), slateMat);
    chim.position.set(0.16, 0.82, -0.16);
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.88 })
    );
    bush.position.set(-0.38, 0.2, 0.32);
    g.add(lawn, walls, roof, door, w1, w2, chim, bush);
  } else if (buildingType === 'villa') {
    const patio = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.06, 1.12),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.76 })
    );
    patio.position.y = 0.1;
    const main = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.5), wallWarm);
    main.position.set(-0.04, 0.37, -0.18);
    main.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.42), wallWarm);
    upper.position.set(0.1, 0.79, -0.2);
    upper.castShadow = true;
    const trimBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.06, 0.54),
      new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.55 })
    );
    trimBand.position.set(-0.04, 0.62, -0.16);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.46), ownerMat);
    topBand.position.set(0.1, 1.0, -0.2);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.1, metalness: 0.72 })
    );
    glass.position.set(0.1, 0.79, 0.02);
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.04, 0.34),
      new THREE.MeshStandardMaterial({
        color: '#06B6D4',
        emissive: '#0369A1',
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.45,
      })
    );
    pool.position.set(-0.08, 0.145, 0.31);
    const palm = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.85 })
    );
    palm.position.set(0.38, 0.24, 0.32);
    g.add(patio, main, upper, trimBand, topBand, glass, pool, palm);
  } else {
    // High-rise glass skyscraper
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.05, 1.12),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.78 })
    );
    plaza.position.y = 0.095;
    const baseLobby = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.76), slateMat);
    baseLobby.position.set(0, 0.28, 0);
    baseLobby.castShadow = true;
    const glassTower = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.48, 0.62),
      new THREE.MeshStandardMaterial({ color: '#0369A1', roughness: 0.14, metalness: 0.76 })
    );
    glassTower.position.set(0, 1.02, 0);
    glassTower.castShadow = true;
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.65), winMat);
      strip.position.set(0, 0.56 + i * 0.32, 0);
      g.add(strip);
    }
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.68), ownerMat);
    crown.position.set(0, 1.8, 0);
    const roofDeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.05, 0.5),
      new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.88 })
    );
    roofDeck.position.set(0, 1.87, 0);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.42, 8), goldMat);
    spire.position.set(0, 2.08, 0);
    g.add(plaza, baseLobby, glassTower, crown, roofDeck, spire);
  }

  // Distinct 3D criterion badges (multi-select: show ALL checked criteria!)
  if (perks.includes('center')) {
    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.08, 14), goldMat);
    fBase.position.set(0.4, 0.13, 0.38);
    const fWater = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.45 })
    );
    fWater.position.set(0.4, 0.26, 0.38);
    g.add(fBase, fWater);
  }
  if (perks.includes('market')) {
    const stall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.24), wallWarm);
    stall.position.set(-0.38, 0.2, 0.4);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.08, 0.3),
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.55 })
    );
    awning.position.set(-0.38, 0.34, 0.4);
    g.add(stall, awning);
  }
  if (perks.includes('police')) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.26, 0.26),
      new THREE.MeshStandardMaterial({ color: '#1E40AF', roughness: 0.42, metalness: 0.2 })
    );
    box.position.set(0.38, 0.21, -0.38);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 12),
      new THREE.MeshStandardMaterial({
        color: '#93C5FD',
        emissive: '#2563EB',
        emissiveIntensity: 1.0,
      })
    );
    beacon.position.set(0.38, 0.39, -0.38);
    g.add(box, beacon);
  }

  return g;
}

function build3DMarket(tier: MonopolyMarketTier, ownerColor: string): THREE.Group {
  const g = new THREE.Group();
  const ownerMat = new THREE.MeshStandardMaterial({
    color: ownerColor,
    roughness: 0.3,
    metalness: 0.25,
  });
  const wallCream = new THREE.MeshStandardMaterial({ color: '#F5EFE0', roughness: 0.68 });
  const darkSlate = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.48, metalness: 0.28 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.24, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#0284C7',
    emissiveIntensity: 0.28,
    roughness: 0.1,
    metalness: 0.7,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: '#FEF08A',
    emissive: '#F59E0B',
    emissiveIntensity: 0.55,
    roughness: 0.15,
  });

  // Owner-colored raised base lot pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.09, 1.28), ownerMat);
  pad.position.y = 0.045;
  pad.receiveShadow = true;
  pad.castShadow = true;
  g.add(pad);

  // Corner owner flag
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8), goldMat);
  pole.position.set(-0.52, 0.48, -0.52);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.03), ownerMat);
  flag.position.set(-0.38, 0.8, -0.52);
  g.add(pole, flag);

  if (tier === 'mini_market') {
    // Adi Market: cozy corner shop with striped red-cream awning
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.04, 1.12),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.82 })
    );
    floor.position.y = 0.1;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.68), wallCream);
    body.position.set(0, 0.39, -0.06);
    body.castShadow = true;
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.09, 0.74), ownerMat);
    roofTrim.position.set(0, 0.68, -0.06);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.04), glassMat);
    frontGlass.position.set(0, 0.28, 0.29);
    // Striped awning overhang
    const awningMatRed = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.52 });
    const awningMatLight = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.55 });
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.165, 0.07, 0.28),
        i % 2 === 0 ? awningMatRed : awningMatLight
      );
      stripe.rotation.x = 0.32;
      stripe.position.set(-0.33 + i * 0.165, 0.49, 0.38);
      g.add(stripe);
    }
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.08), darkSlate);
    signBox.position.set(0, 0.8, 0.24);
    const signGlow = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.02), warmGlowMat);
    signGlow.position.set(0, 0.8, 0.285);
    g.add(floor, body, roofTrim, frontGlass, signBox, signGlow);
  } else if (tier === 'supermarket') {
    // Supermarket: wide modern blue/emerald store with glass front & parking stripes
    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.05, 1.16),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
    );
    lot.position.y = 0.1;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.72, 0.78),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55 })
    );
    body.position.set(0, 0.48, -0.09);
    body.castShadow = true;
    const topFascia = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.22, 0.84),
      new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.42 })
    );
    topFascia.position.set(0, 0.88, -0.08);
    const accentStripe = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.07, 0.86), goldMat);
    accentStripe.position.set(0, 0.76, -0.07);
    const windowWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.44, 0.04), glassMat);
    windowWall.position.set(0, 0.36, 0.31);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.26), ownerMat);
    canopy.position.set(0, 0.52, 0.42);
    const rooftopSign = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.1), darkSlate);
    rooftopSign.position.set(0, 1.1, 0.26);
    const rooftopGlow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.03), warmGlowMat);
    rooftopGlow.position.set(0, 1.1, 0.32);
    const ac1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.24), darkSlate);
    ac1.position.set(-0.24, 1.07, -0.22);
    const ac2 = ac1.clone();
    ac2.position.x = 0.24;
    g.add(lot, body, topFascia, accentStripe, windowWall, canopy, rooftopSign, rooftopGlow, ac1, ac2);
  } else {
    // AVM / Grand Shopping Mall: multi-tier atrium complex with golden dome
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.06, 1.18),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.72 })
    );
    plaza.position.y = 0.1;
    const baseHall = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.58, 0.94), wallCream);
    baseHall.position.set(0, 0.42, -0.02);
    baseHall.castShadow = true;
    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.76), wallCream);
    upperHall.position.set(0, 0.95, -0.04);
    upperHall.castShadow = true;
    const glassCurtain1 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.4, 0.97), glassMat);
    glassCurtain1.position.set(0, 0.4, -0.02);
    const glassCurtain2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.79), glassMat);
    glassCurtain2.position.set(0, 0.96, -0.04);
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.98), ownerMat);
    band1.position.set(0, 0.71, -0.02);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.82), goldMat);
    band2.position.set(0, 1.24, -0.04);
    // Grand glowing glass-and-gold atrium dome
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 18), darkSlate);
    domeBase.position.set(0, 1.35, -0.04);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      warmGlowMat
    );
    dome.position.set(0, 1.42, -0.04);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.38, 8), goldMat);
    spire.position.set(0, 1.88, -0.04);
    // Grand entrance portal arch
    const portal = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), goldMat);
    portal.position.set(0, 0.28, 0.48);
    const portalGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.06), warmGlowMat);
    portalGlow.position.set(0, 0.25, 0.54);
    g.add(
      plaza,
      baseHall,
      upperHall,
      glassCurtain1,
      glassCurtain2,
      band1,
      band2,
      domeBase,
      dome,
      spire,
      portal,
      portalGlow
    );
  }

  return g;
}

function build3DBearTrap(ownerColor: string): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.36,
    metalness: 0.82,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.42,
    metalness: 0.72,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    emissive: '#991B1B',
    emissiveIntensity: 0.45,
    roughness: 0.4,
    metalness: 0.35,
  });
  const ownerMat = new THREE.MeshStandardMaterial({
    color: ownerColor,
    roughness: 0.35,
    metalness: 0.3,
  });

  // Ground warning ring in owner color
  const warnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.56, 20),
    new THREE.MeshBasicMaterial({
      color: ownerColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.025;
  g.add(warnRing);

  // Outer open steel jaws ring
  const jawRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 20), ironMat);
  jawRing.rotation.x = Math.PI / 2;
  jawRing.position.y = 0.09;
  jawRing.castShadow = true;
  g.add(jawRing);

  // Jagged iron teeth around the jaws
  const toothGeo = new THREE.ConeGeometry(0.05, 0.14, 4);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, darkIronMat);
    tooth.position.set(Math.cos(a) * 0.36, 0.16, Math.sin(a) * 0.36);
    g.add(tooth);
  }

  // Spring bar across trap
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.09), ironMat);
  bar.position.y = 0.05;
  g.add(bar);

  // Center trigger pressure plate
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 14), plateMat);
  plate.position.y = 0.055;
  g.add(plate);

  // Owner anchor peg
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 10), ownerMat);
  peg.position.set(0.45, 0.08, 0);
  g.add(peg);

  return g;
}

function build3DPrison(maxAnisotropy: number): {
  group: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  signTex: THREE.CanvasTexture;
} {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88, metalness: 0.08 });
  const darkWallMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82, metalness: 0.12 });
  const yardMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.94 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.42, metalness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.55 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#EF4444',
    emissive: '#EF4444',
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  // Ground concrete slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.4, 5.2), yardMat);
  slab.position.y = -0.15;
  slab.receiveShadow = true;
  slab.castShadow = true;
  g.add(slab);

  // Back & side perimeter walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.35, 0.32), concreteMat);
  backWall.position.set(0, 0.72, -2.3);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 5.0), concreteMat);
  leftWall.position.set(-2.3, 0.72, 0);
  leftWall.castShadow = true;
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 5.0), concreteMat);
  rightWall.position.set(2.3, 0.72, 0);
  rightWall.castShadow = true;
  g.add(backWall, leftWall, rightWall);

  // Front iron-bar gate (open visibility so imprisoned tokens are clearly seen!)
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.24, 0.3), darkWallMat);
  frontCurb.position.set(0, 0.16, 2.3);
  const frontTopBeam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.2, 0.28), ironMat);
  frontTopBeam.position.set(0, 1.35, 2.3);
  g.add(frontCurb, frontTopBeam);
  for (let x = -1.95; x <= 1.96; x += 0.48) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), ironMat);
    bar.position.set(x, 0.76, 2.3);
    bar.castShadow = true;
    g.add(bar);
  }

  // Rear cell block house
  const cellBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.9, 1.5), concreteMat);
  cellBody.position.set(-0.2, 1.0, -1.45);
  cellBody.castShadow = true;
  cellBody.receiveShadow = true;
  const cellRoof = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.24, 1.75), darkWallMat);
  cellRoof.position.set(-0.2, 2.02, -1.45);
  const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.09, 1.78), stripeMat);
  roofStripe.position.set(-0.2, 2.16, -1.45);
  g.add(cellBody, cellRoof, roofStripe);

  // Barred cell windows
  for (const wx of [-1.05, 0.65]) {
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.08), ironMat);
    hole.position.set(wx, 1.25, -0.68);
    g.add(hole);
  }

  // Corner watchtower + rotating red alert beacon
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.95, 1.05), darkWallMat);
  tower.position.set(1.85, 1.52, -1.85);
  tower.castShadow = true;
  const towerCap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 1.3), ironMat);
  towerCap.position.set(1.85, 3.05, -1.85);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), beaconMat);
  beacon.position.set(1.85, 3.35, -1.85);
  g.add(tower, towerCap, beacon);

  // Bold sign plate above the front iron gate
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 86);
  ctx.fillStyle = '#FACC15';
  ctx.font = '900 54px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HƏBS', 128, 50);
  const signTex = new THREE.CanvasTexture(c);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = maxAnisotropy;
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.72, 0.14),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
  );
  signBoard.position.set(0, 1.78, 2.3);
  g.add(signBoard);

  g.position.set(PRISON_WORLD_X, 0, PRISON_WORLD_Z);
  g.rotation.y = 0.58; // Angled slightly toward camera so front gate & prisoners stay clearly visible!
  return { group: g, beaconMat, signTex };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createTileTexture(
  tile: MonopolyState['tiles'][number],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const { side } = getTileGridCoords(tile.index);

  if (tile.kind === 'start') {
    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#FACC15');
    grad.addColorStop(1, '#16A34A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B1120';
    ctx.font = '900 94px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', S / 2, 200);
    // Bold green/gold pill badge
    ctx.fillStyle = '#0B1120';
    drawRoundedRect(ctx, 116, 286, 280, 92, 24);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.font = '900 60px Outfit, sans-serif';
    ctx.fillText('+$300', S / 2, 334);
  } else if (tile.kind === 'jail' || tile.kind === 'goto_jail') {
    const isGo = tile.kind === 'goto_jail';
    ctx.fillStyle = isGo ? '#DC2626' : '#334155';
    ctx.fillRect(0, 0, S, S);
    // Inner cell block
    ctx.fillStyle = isGo ? '#FEE2E2' : '#CBD5E1';
    ctx.fillRect(34, 34, S - 68, S - 68);
    // Iron bars
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 22;
    for (let x = 112; x <= 400; x += 72) {
      ctx.beginPath();
      ctx.moveTo(x, 70);
      ctx.lineTo(x, 300);
      ctx.stroke();
    }
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(76, 130);
    ctx.lineTo(436, 130);
    ctx.moveTo(76, 240);
    ctx.lineTo(436, 240);
    ctx.stroke();
    ctx.fillStyle = isGo ? '#991B1B' : '#0F172A';
    ctx.font = '900 84px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.name, S / 2, 392);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
  } else if (tile.kind === 'parking') {
    const grad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, 280);
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(1, '#0369A1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 168, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 245px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', S / 2, S / 2 + 12);
  } else if (tile.kind === 'move_step') {
    const isForward = (tile.stepDelta ?? 0) > 0;
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    if (isForward) {
      grad.addColorStop(0, '#86EFAC');
      grad.addColorStop(1, '#16A34A');
    } else {
      grad.addColorStop(0, '#FDA4AF');
      grad.addColorStop(1, '#E11D48');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    // Double bold dark-ink chevrons (high contrast!)
    const cy1 = isForward ? 152 : 122;
    const cy2 = isForward ? 236 : 206;
    const dy = isForward ? -66 : 66;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.moveTo(154, cy1);
    ctx.lineTo(256, cy1 + dy);
    ctx.lineTo(358, cy1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(154, cy2);
    ctx.lineTo(256, cy2 + dy);
    ctx.lineTo(358, cy2);
    ctx.stroke();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(154, cy1);
    ctx.lineTo(256, cy1 + dy);
    ctx.lineTo(358, cy1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(154, cy2);
    ctx.lineTo(256, cy2 + dy);
    ctx.lineTo(358, cy2);
    ctx.stroke();

    // Big bold step delta text with thick dark outline
    ctx.font = '900 156px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#0F172A';
    ctx.strokeText(tile.name, S / 2, 378);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(tile.name, S / 2, 378);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
  } else if (tile.kind === 'market') {
    // BOLD AMBER/GOLD MARKET TILE (distinctive & razor sharp!)
    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#FDE047');
    grad.addColorStop(1, '#EA580C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    // Inner bright plaque so dark shopping bag icon pops hard
    ctx.fillStyle = '#FEF9C3';
    drawRoundedRect(ctx, 48, 48, S - 96, S - 96, 36);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Bold striped market awning at top of plaque
    const stripeW = (S - 112) / 6;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#B91C1C' : '#0F172A';
      ctx.fillRect(56 + i * stripeW, 56, stripeW + 1, 56);
    }

    // Crisp shopping bag icon (dark outline + saturated teal fill)
    const bx = S / 2;
    const by = 246;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(bx, by - 58, 44, Math.PI, 0);
    ctx.stroke();

    ctx.fillStyle = '#0284C7';
    drawRoundedRect(ctx, bx - 78, by - 54, 156, 136, 18);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 16;
    ctx.stroke();

    // Dollar emblem inside shopping bag
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 10;
    ctx.font = '900 84px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('$', bx, by + 18);
    ctx.fillText('$', bx, by + 18);

    // Bold MARKET banner label
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, 84, 362, S - 168, 76, 18);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.font = '900 54px Outfit, sans-serif';
    ctx.fillText('MARKET', S / 2, 402);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
  } else if (tile.kind === 'swap') {
    // BOLD HIGH-CONTRAST SWAP TILE ("YER DƏYİŞ" / player exchange!)
    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#A855F7');
    grad.addColorStop(1, '#0891B2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    ctx.fillStyle = '#F5F3FF';
    drawRoundedRect(ctx, 48, 48, S - 96, S - 96, 36);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Right-pointing bold top arrow
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(132, 174);
    ctx.lineTo(368, 174);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(312, 118);
    ctx.lineTo(378, 174);
    ctx.lineTo(312, 230);
    ctx.stroke();
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(132, 174);
    ctx.lineTo(368, 174);
    ctx.stroke();

    // Left-pointing bold bottom arrow
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(380, 272);
    ctx.lineTo(144, 272);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(200, 216);
    ctx.lineTo(134, 272);
    ctx.lineTo(200, 328);
    ctx.stroke();
    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(380, 272);
    ctx.lineTo(144, 272);
    ctx.stroke();

    // Bold bottom label
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, 84, 362, S - 168, 76, 18);
    ctx.fill();
    ctx.fillStyle = '#67E8F9';
    ctx.font = '900 50px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YER DƏYİŞ', S / 2, 402);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
  } else {
    // CLEAN BUILDABLE PLOT TILE (HIGH-CONTRAST DARK-OUTLINED SYMBOLS!)
    const accent = tile.districtColor ?? '#0284C7';
    ctx.fillStyle = '#E5DAC2';
    ctx.fillRect(0, 0, S, S);

    ctx.fillStyle = '#D5C7A8';
    const step = 64;
    for (let y = 0; y < S; y += step) {
      for (let x = 0; x < S; x += step) {
        if (((x + y) / step) % 2 === 0) {
          ctx.fillRect(x, y, step, step);
        }
      }
    }

    // Vibrant outer district accent bar oriented toward center of board
    ctx.fillStyle = accent;
    const bar = 86;
    if (side === 'bottom') ctx.fillRect(0, 0, S, bar);
    else if (side === 'top') ctx.fillRect(0, S - bar, S, bar);
    else if (side === 'left') ctx.fillRect(S - bar, 0, bar, S);
    else ctx.fillRect(0, 0, bar, S);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 10;
    if (side === 'bottom') { ctx.beginPath(); ctx.moveTo(0, bar); ctx.lineTo(S, bar); ctx.stroke(); }
    else if (side === 'top') { ctx.beginPath(); ctx.moveTo(0, S - bar); ctx.lineTo(S, S - bar); ctx.stroke(); }
    else if (side === 'left') { ctx.beginPath(); ctx.moveTo(S - bar, 0); ctx.lineTo(S - bar, S); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(bar, 0); ctx.lineTo(bar, S); ctx.stroke(); }

    const px = side === 'right' ? 122 : 62;
    const py = side === 'bottom' ? 124 : 62;
    const pw = 328;
    const ph = 328;

    // Rich green lot pad with sharp dark dashed perimeter
    ctx.fillStyle = '#65A30D';
    drawRoundedRect(ctx, px, py, pw, ph, 26);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 12;
    ctx.setLineDash([24, 16]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bold high-contrast house icon: deep navy walls + saturated crimson roof + bright gold door!
    const cx = px + pw / 2;
    const cy = py + ph / 2 + 16;

    // Walls
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.rect(cx - 68, cy - 18, 136, 94);
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    // Bold pitched roof
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 102);
    ctx.lineTo(cx + 98, cy - 12);
    ctx.lineTo(cx - 98, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#0F172A';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // High-contrast golden door
    ctx.fillStyle = '#FACC15';
    drawRoundedRect(ctx, cx - 22, cy + 16, 44, 60, 8);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    // Thick high-contrast dark frame border so every tile stays razor sharp
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, S - 24, S - 24);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCenterBoardTexture(
  mapId: MonopolyMapId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const palettes: Record<MonopolyMapId, [string, string, string]> = {
    city: ['#1E293B', '#0F172A', '#38BDF8'],
    foothill: ['#1B4332', '#0D2818', '#A3E635'],
    snow: ['#1E3A5F', '#0F2540', '#BAE6FD'],
    desert: ['#78350F', '#451A03', '#FBBF24'],
    coast: ['#0E7490', '#164E63', '#FDE68A'],
    volcano: ['#450A0A', '#1C1917', '#F97316'],
  };
  const [c1, c2, accent] = palettes[mapId];

  const rad = ctx.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, 680);
  rad.addColorStop(0, c1);
  rad.addColorStop(1, c2);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, S, S);

  // Subtle architectural cross grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 4;
  for (let i = 64; i < S; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }

  // Decorative double inlay frame
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 10;
  ctx.strokeRect(42, 42, S - 84, S - 84);
  ctx.lineWidth = 4;
  ctx.strokeRect(68, 68, S - 136, S - 136);
  ctx.globalAlpha = 1;

  // Center recessed dice tray ring
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 238, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.stroke();

  // Compass ticks around dice tray
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = i % 4 === 0 ? 255 : 268;
    const r1 = 296;
    ctx.beginPath();
    ctx.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    ctx.lineTo(S / 2 + Math.cos(a) * r1, S / 2 + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Stylized Monopoly title watermark along bottom inner band
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.font = '900 88px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONOPOLY', S / 2, 165);
  ctx.fillText('3D', S / 2, 865);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGroundTexture(
  mapId: MonopolyMapId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  if (mapId === 'city') {
    // Clean urban park & concrete block base (real 3D asphalt avenues sit cleanly on top!)
    ctx.fillStyle = '#4A5D46';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#53684F';
    for (let y = 0; y < S; y += 64) {
      for (let x = 0; x < S; x += 64) {
        if (((x + y) / 64) % 2 === 0) ctx.fillRect(x, y, 64, 64);
      }
    }
    ctx.strokeStyle = 'rgba(226,232,240,0.08)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, S - 4, S - 4);
  } else if (mapId === 'foothill') {
    ctx.fillStyle = '#3B6E22';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(134,239,172,0.14)' : 'rgba(20,83,45,0.2)';
      ctx.beginPath();
      ctx.arc((i * 137) % S, (i * 223) % S, 6 + (i % 14), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapId === 'snow') {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.ellipse((i * 119) % S, (i * 197) % S, 36, 12, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapId === 'desert') {
    ctx.fillStyle = '#C98A42';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(254,243,199,0.25)';
    ctx.lineWidth = 10;
    for (let y = 0; y < S; y += 34) {
      ctx.beginPath();
      for (let x = 0; x <= S; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + y * 0.1) * 10);
      }
      ctx.stroke();
    }
  } else if (mapId === 'coast') {
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(186,230,253,0.34)';
    ctx.lineWidth = 6;
    for (let y = 16; y < S; y += 38) {
      ctx.beginPath();
      for (let x = 0; x <= S; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + y * 0.2) * 8);
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 8;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 61) % S, 0);
      ctx.bezierCurveTo(
        (i * 130) % S,
        170,
        (i * 80 + 200) % S,
        340,
        (i * 190) % S,
        S
      );
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSkyscraperWindowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 12; y < 248; y += 22) {
    for (let x = 10; x < 118; x += 22) {
      const lit = ((x * 7 + y * 13) % 5) !== 0;
      ctx.fillStyle = lit ? ((x + y) % 3 === 0 ? '#FEF08A' : '#7DD3FC') : '#0F172A';
      ctx.fillRect(x, y, 14, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createDieFaceTexture(val: number, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F8F4E8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);

  const pips: Record<number, [number, number][]> = {
    1: [[128, 128]],
    2: [[68, 68], [188, 188]],
    3: [[68, 68], [128, 128], [188, 188]],
    4: [[68, 68], [188, 68], [68, 188], [188, 188]],
    5: [[68, 68], [188, 68], [128, 128], [68, 188], [188, 188]],
    6: [[68, 56], [188, 56], [68, 128], [188, 128], [68, 200], [188, 200]],
  };
  ctx.fillStyle = val === 1 ? '#DC2626' : '#0F172A';
  for (const [px, py] of pips[val] ?? pips[1]) {
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildDieMesh(maxAnisotropy: number): THREE.Mesh {
  // Face order for BoxGeometry: +X(2), -X(5), +Y(1), -Y(6), +Z(3), -Z(4)
  const faces = [2, 5, 1, 6, 3, 4];
  const mats = faces.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: createDieFaceTexture(v, maxAnisotropy),
        roughness: 0.24,
        metalness: 0.06,
      })
  );
  const die = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.38, 1.38), mats);
  die.castShadow = true;
  die.receiveShadow = true;
  return die;
}

function getDieRotationForTop(val: number): [number, number, number] {
  switch (val) {
    case 1: return [0, 0, 0];
    case 6: return [Math.PI, 0, 0];
    case 2: return [0, 0, Math.PI / 2];
    case 5: return [0, 0, -Math.PI / 2];
    case 3: return [-Math.PI / 2, 0, 0];
    case 4: return [Math.PI / 2, 0, 0];
    default: return [0, 0, 0];
  }
}

interface EnvConfig {
  sky: string;
  fog: string;
  fogDensity: number;
  rimColor: string;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
}

const ENV_CONFIGS: Record<MonopolyMapId, EnvConfig> = {
  city: {
    sky: '#5C9CE6',
    fog: '#89B9EE',
    fogDensity: 0.0085,
    rimColor: '#1E293B',
    keyColor: '#FFF1D6',
    keyIntensity: 1.48,
    hemiSky: '#BFE0FF',
    hemiGround: '#334155',
    hemiIntensity: 0.65,
  },
  foothill: {
    sky: '#6CB8E8',
    fog: '#A6D7BC',
    fogDensity: 0.009,
    rimColor: '#3E2723',
    keyColor: '#FFF2CC',
    keyIntensity: 1.5,
    hemiSky: '#CBEFFF',
    hemiGround: '#2D5A27',
    hemiIntensity: 0.68,
  },
  snow: {
    sky: '#7AB4EC',
    fog: '#CFE4F7',
    fogDensity: 0.01,
    rimColor: '#334155',
    keyColor: '#F8FAFC',
    keyIntensity: 1.38,
    hemiSky: '#E0F2FE',
    hemiGround: '#475569',
    hemiIntensity: 0.64,
  },
  desert: {
    sky: '#E69F45',
    fog: '#F5CB86',
    fogDensity: 0.01,
    rimColor: '#451A03',
    keyColor: '#FFE8B6',
    keyIntensity: 1.62,
    hemiSky: '#FEF3C7',
    hemiGround: '#7C4716',
    hemiIntensity: 0.66,
  },
  coast: {
    sky: '#38BDF8',
    fog: '#8CE0F5',
    fogDensity: 0.0085,
    rimColor: '#713F12',
    keyColor: '#FFF8DC',
    keyIntensity: 1.55,
    hemiSky: '#CFFAFE',
    hemiGround: '#0E7490',
    hemiIntensity: 0.66,
  },
  volcano: {
    sky: '#2D1420',
    fog: '#451A1E',
    fogDensity: 0.012,
    rimColor: '#292524',
    keyColor: '#FDBA74',
    keyIntensity: 1.45,
    hemiSky: '#FB923C',
    hemiGround: '#1C1917',
    hemiIntensity: 0.62,
  },
};

const CITY_ROAD_TOP_Y = -0.29;
const CITY_SIDEWALK_TOP_Y = -0.21;
const CITY_AVE_FRONT_Z = 11.4;
const CITY_AVE_BACK_Z = -11.4;
const CITY_AVE_EAST_X = 11.4;
const CITY_AVE_WEST_X = -18.2;
const CITY_ROAD_WIDTH = 2.8;
const CITY_LANE_OFFSET = 0.68;

interface CityCarActor {
  group: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  speed: number;
  minBound: number;
  maxBound: number;
}

interface CityPedActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  axis: 'x' | 'z';
  dir: 1 | -1;
  walkCoord: number;
  pos: number;
  speed: number;
  phase: number;
  minBound: number;
  maxBound: number;
}

interface CityTrafficState {
  cars: CityCarActor[];
  peds: CityPedActor[];
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2A303B';
  ctx.fillRect(0, 0, W, H);
  // Fine aggregate asphalt noise
  for (let i = 0; i < 650; i++) {
    const gx = (i * 97) % W;
    const gy = (i * 53) % H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(gx, gy, 3, 2);
  }
  // Solid white outer lane lines
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 4, W, 5);
  ctx.fillRect(0, H - 9, W, 5);
  // Dashed amber centerline divider
  ctx.fillStyle = '#FACC15';
  for (let x = 12; x < W; x += 64) {
    ctx.fillRect(x, H / 2 - 4, 34, 3);
    ctx.fillRect(x, H / 2 + 1, 34, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  for (let i = 0; i <= S; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }
  // Subtle paving tonal variation
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 64) {
      ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(51,65,85,0.06)';
      ctx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildCityCar(colorHex: string, style: 'sedan' | 'suv' | 'taxi' | 'van'): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: style === 'taxi' ? '#FACC15' : colorHex,
    roughness: 0.28,
    metalness: 0.45,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.1,
    metalness: 0.78,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    roughness: 0.25,
    metalness: 0.8,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#FEF9C3',
    emissive: '#FDE047',
    emissiveIntensity: 1.0,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#EF4444',
    emissive: '#DC2626',
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Oriented facing +X by default so rotation.y maps cleanly to road directions
  const len = style === 'van' ? 1.56 : style === 'suv' ? 1.48 : 1.38;
  const wid = style === 'van' ? 0.72 : 0.66;
  const bodyH = style === 'van' ? 0.44 : style === 'suv' ? 0.34 : 0.26;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH, wid), bodyMat);
  chassis.position.y = 0.15 + bodyH / 2;
  chassis.castShadow = true;
  g.add(chassis);

  const cabLen = style === 'van' ? len * 0.88 : style === 'suv' ? len * 0.68 : len * 0.56;
  const cabH = style === 'van' ? 0.34 : 0.26;
  const cabX = style === 'van' ? -0.04 : style === 'suv' ? -0.08 : -0.06;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabLen, cabH, wid * 0.86), bodyMat);
  cabin.position.set(cabX, 0.15 + bodyH + cabH / 2 - 0.02, 0);
  cabin.castShadow = true;
  g.add(cabin);

  const winBand = new THREE.Mesh(
    new THREE.BoxGeometry(cabLen + 0.03, cabH * 0.68, wid * 0.88),
    glassMat
  );
  winBand.position.set(cabX, 0.15 + bodyH + cabH * 0.46, 0);
  g.add(winBand);

  if (style === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.24),
      new THREE.MeshStandardMaterial({ color: '#FFFDF5', emissive: '#FEF08A', emissiveIntensity: 0.7 })
    );
    sign.position.set(cabX, 0.15 + bodyH + cabH + 0.02, 0);
    g.add(sign);
  }

  // 4 wheels with rims grounded flush at y = 0
  const wheelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.11, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.125, 10);
  rimGeo.rotateX(Math.PI / 2);
  const wx = len * 0.31;
  const wz = wid * 0.49;
  for (const [x, z] of [
    [wx, wz],
    [wx, -wz],
    [-wx, wz],
    [-wx, -wz],
  ]) {
    const tire = new THREE.Mesh(wheelGeo, wheelMat);
    tire.position.set(x, 0.15, z);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(x, 0.15, z);
    g.add(tire, rim);
  }

  // Headlights (+X front) and taillights (-X rear)
  const lightGeo = new THREE.BoxGeometry(0.05, 0.08, 0.14);
  for (const z of [-wid * 0.3, wid * 0.3]) {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(len / 2 + 0.01, 0.29, z);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(-len / 2 - 0.01, 0.29, z);
    g.add(hl, tl);
  }

  return g;
}

function buildCityPedestrian(
  shirtHex: string,
  pantsHex: string,
  skinHex: string,
  hairHex: string
): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.82 });

  // Articulated legs pivoted at the hip (y = 0.28)
  const legGeo = new THREE.BoxGeometry(0.09, 0.28, 0.095);
  legGeo.translate(0, -0.14, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(0, 0.28, 0.06);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0, 0.28, -0.06);
  g.add(leftLeg, rightLeg);

  // Torso jacket
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.24), shirtMat);
  torso.position.y = 0.42;
  torso.castShadow = true;
  g.add(torso);

  // Articulated arms pivoted at the shoulder (y = 0.54)
  const armGeo = new THREE.BoxGeometry(0.075, 0.25, 0.075);
  armGeo.translate(0, -0.11, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(0, 0.53, 0.16);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0, 0.53, -0.16);
  g.add(leftArm, rightArm);

  // Head + hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
  head.position.y = 0.66;
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(-0.01, 0.67, 0);
  g.add(head, hair);

  return { group: g, leftLeg, rightLeg, leftArm, rightArm };
}

function populateEnvironment(
  envGroup: THREE.Group,
  mapId: MonopolyMapId,
  centerFeltMat: THREE.MeshStandardMaterial,
  boardRimMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number,
  ownedTextures: THREE.Texture[],
  cityTraffic: CityTrafficState
) {
  while (envGroup.children.length > 0) {
    envGroup.remove(envGroup.children[0]);
  }
  while (ownedTextures.length > 0) {
    ownedTextures.pop()?.dispose();
  }
  cityTraffic.cars.length = 0;
  cityTraffic.peds.length = 0;

  const cfg = ENV_CONFIGS[mapId];
  boardRimMat.color.set(cfg.rimColor);

  const centerTex = createCenterBoardTexture(mapId, maxAnisotropy);
  ownedTextures.push(centerTex);
  centerFeltMat.map = centerTex;
  centerFeltMat.color.set('#FFFFFF');
  centerFeltMat.needsUpdate = true;

  const groundTex = createGroundTexture(mapId, maxAnisotropy);
  ownedTextures.push(groundTex);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: mapId === 'coast' ? 0.22 : 0.9,
    metalness: mapId === 'coast' ? 0.28 : 0.02,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(115, 56), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  envGroup.add(ground);

  const ringRadiusMin = 12.6;

  if (mapId === 'city') {
    const winTex = createSkyscraperWindowTexture(maxAnisotropy);
    const asphaltTexH = createAsphaltTexture(maxAnisotropy);
    const asphaltTexV = asphaltTexH.clone();
    asphaltTexV.needsUpdate = true;
    const sidewalkTex = createSidewalkTexture(maxAnisotropy);
    sidewalkTex.repeat.set(8, 1);
    ownedTextures.push(winTex, asphaltTexH, asphaltTexV, sidewalkTex);

    const asphaltMatH = new THREE.MeshStandardMaterial({
      map: asphaltTexH,
      roughness: 0.9,
      metalness: 0.04,
    });
    const asphaltMatV = new THREE.MeshStandardMaterial({
      map: asphaltTexV,
      roughness: 0.9,
      metalness: 0.04,
    });
    const intersectionMat = new THREE.MeshStandardMaterial({
      color: '#2A303B',
      roughness: 0.9,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const crosswalkMat = new THREE.MeshStandardMaterial({
      color: '#F1F5F9',
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 });

    const roadLen = 96;
    const roadY = CITY_ROAD_TOP_Y - 0.03;

    // 4 asphalt avenues framing the board AND routing cleanly outside the 3D Prison!
    for (const rz of [CITY_AVE_FRONT_Z, CITY_AVE_BACK_Z]) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.06, CITY_ROAD_WIDTH), asphaltMatH);
      road.position.set(0, roadY, rz);
      road.receiveShadow = true;
      envGroup.add(road);
    }
    for (const rx of [CITY_AVE_EAST_X, CITY_AVE_WEST_X]) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.06, CITY_ROAD_WIDTH), asphaltMatV);
      road.rotation.y = Math.PI / 2;
      road.position.set(rx, roadY, 0);
      road.receiveShadow = true;
      envGroup.add(road);
    }

    // Crisp dark intersections + zebra crosswalks at all 4 avenue crossings
    const ixXs = [CITY_AVE_EAST_X, CITY_AVE_WEST_X];
    const ixZs = [CITY_AVE_FRONT_Z, CITY_AVE_BACK_Z];
    for (const ix of ixXs) {
      for (const iz of ixZs) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(CITY_ROAD_WIDTH + 0.08, 0.062, CITY_ROAD_WIDTH + 0.08),
          intersectionMat
        );
        box.position.set(ix, roadY + 0.004, iz);
        box.receiveShadow = true;
        envGroup.add(box);

        // Zebra crosswalk stripes on all 4 sides of each intersection
        for (let s = -2; s <= 2; s++) {
          const offset = s * 0.48;
          for (const dir of [-1, 1]) {
            const stripeH = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.24), crosswalkMat);
            stripeH.rotation.x = -Math.PI / 2;
            stripeH.position.set(ix + dir * (CITY_ROAD_WIDTH / 2 + 0.46), CITY_ROAD_TOP_Y + 0.008, iz + offset);
            const stripeV = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.65), crosswalkMat);
            stripeV.rotation.x = -Math.PI / 2;
            stripeV.position.set(ix + offset, CITY_ROAD_TOP_Y + 0.008, iz + dir * (CITY_ROAD_WIDTH / 2 + 0.46));
            envGroup.add(stripeH, stripeV);
          }
        }
      }
    }

    // Raised concrete sidewalks (səki) flanking every avenue (with clean gaps at intersections!)
    const swH = 0.14;
    const swY = CITY_SIDEWALK_TOP_Y - swH / 2;
    const addSidewalkSeg = (x1: number, x2: number, z1: number, z2: number) => {
      const lenX = Math.abs(x2 - x1);
      const lenZ = Math.abs(z2 - z1);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(lenX, swH, lenZ), sidewalkMat);
      seg.position.set((x1 + x2) / 2, swY, (z1 + z2) / 2);
      seg.receiveShadow = true;
      seg.castShadow = true;
      envGroup.add(seg);
      // Slight darker edge curb trim
      const curb = new THREE.Mesh(new THREE.BoxGeometry(lenX + 0.06, 0.04, lenZ + 0.06), curbMat);
      curb.position.set((x1 + x2) / 2, CITY_SIDEWALK_TOP_Y - 0.12, (z1 + z2) / 2);
      envGroup.add(curb);
    };

    const swW = 1.25;
    const roadHalf = CITY_ROAD_WIDTH / 2; // 1.4
    // Front E-W avenue sidewalks (both sides, camera side completely clear!)
    addSidewalkSeg(-46, CITY_AVE_WEST_X - roadHalf, CITY_AVE_FRONT_Z - roadHalf - swW, CITY_AVE_FRONT_Z - roadHalf);
    addSidewalkSeg(CITY_AVE_WEST_X + roadHalf, CITY_AVE_EAST_X - roadHalf, CITY_AVE_FRONT_Z - roadHalf - swW, CITY_AVE_FRONT_Z - roadHalf);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, 46, CITY_AVE_FRONT_Z - roadHalf - swW, CITY_AVE_FRONT_Z - roadHalf);
    addSidewalkSeg(-46, CITY_AVE_WEST_X - roadHalf, CITY_AVE_FRONT_Z + roadHalf, CITY_AVE_FRONT_Z + roadHalf + swW);
    addSidewalkSeg(CITY_AVE_WEST_X + roadHalf, CITY_AVE_EAST_X - roadHalf, CITY_AVE_FRONT_Z + roadHalf, CITY_AVE_FRONT_Z + roadHalf + swW);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, 46, CITY_AVE_FRONT_Z + roadHalf, CITY_AVE_FRONT_Z + roadHalf + swW);

    // Back E-W avenue sidewalks
    addSidewalkSeg(-46, CITY_AVE_WEST_X - roadHalf, CITY_AVE_BACK_Z + roadHalf, CITY_AVE_BACK_Z + roadHalf + swW);
    addSidewalkSeg(CITY_AVE_WEST_X + roadHalf, CITY_AVE_EAST_X - roadHalf, CITY_AVE_BACK_Z + roadHalf, CITY_AVE_BACK_Z + roadHalf + swW);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, 46, CITY_AVE_BACK_Z + roadHalf, CITY_AVE_BACK_Z + roadHalf + swW);
    addSidewalkSeg(-46, CITY_AVE_WEST_X - roadHalf, CITY_AVE_BACK_Z - roadHalf - swW, CITY_AVE_BACK_Z - roadHalf);
    addSidewalkSeg(CITY_AVE_WEST_X + roadHalf, CITY_AVE_EAST_X - roadHalf, CITY_AVE_BACK_Z - roadHalf - swW, CITY_AVE_BACK_Z - roadHalf);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, 46, CITY_AVE_BACK_Z - roadHalf - swW, CITY_AVE_BACK_Z - roadHalf);

    // East N-S avenue sidewalks
    addSidewalkSeg(CITY_AVE_EAST_X - roadHalf - swW, CITY_AVE_EAST_X - roadHalf, CITY_AVE_BACK_Z + roadHalf + swW, CITY_AVE_FRONT_Z - roadHalf - swW);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, CITY_AVE_EAST_X + roadHalf + swW, CITY_AVE_BACK_Z + roadHalf + swW, CITY_AVE_FRONT_Z - roadHalf - swW);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, CITY_AVE_EAST_X + roadHalf + swW, -46, CITY_AVE_BACK_Z - roadHalf - swW);
    addSidewalkSeg(CITY_AVE_EAST_X + roadHalf, CITY_AVE_EAST_X + roadHalf + swW, CITY_AVE_FRONT_Z + roadHalf + swW, 46);

    // West outer N-S avenue sidewalks
    addSidewalkSeg(CITY_AVE_WEST_X - roadHalf - swW, CITY_AVE_WEST_X - roadHalf, CITY_AVE_BACK_Z + roadHalf + swW, CITY_AVE_FRONT_Z - roadHalf - swW);
    addSidewalkSeg(CITY_AVE_WEST_X - roadHalf - swW, CITY_AVE_WEST_X - roadHalf, -46, CITY_AVE_BACK_Z - roadHalf - swW);
    addSidewalkSeg(CITY_AVE_WEST_X + roadHalf, CITY_AVE_WEST_X + roadHalf + swW, CITY_AVE_BACK_Z + roadHalf + swW, CITY_AVE_FRONT_Z - roadHalf - swW);

    // Compact city plaza apron inside the avenue loop around the board & prison
    const innerPlaza = new THREE.Mesh(
      new THREE.BoxGeometry(24.3, 0.08, 17.5),
      new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.92 })
    );
    innerPlaza.position.set(-3.4, -0.31, 0);
    innerPlaza.receiveShadow = true;
    envGroup.add(innerPlaza);

    // Warm streetlamps along the back & side sidewalks (zero foreground obstruction!)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.6 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#FDE047',
      emissiveIntensity: 1.0,
    });
    const lampSpots: [number, number][] = [
      [-12, -13.4], [-4, -13.4], [4, -13.4], [14.5, -13.4], [22, -13.4],
      [-22.2, -13.4], [13.4, -5], [13.4, 2], [-20.2, -5], [-20.2, 3],
    ];
    for (const [lx, lz] of lampSpots) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 6), poleMat);
      pole.position.set(lx, CITY_SIDEWALK_TOP_Y + 0.95, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lampMat);
      bulb.position.set(lx, CITY_SIDEWALK_TOP_Y + 1.96, lz);
      envGroup.add(pole, bulb);
    }

    // SKYSCRAPERS — STRICTLY BEHIND & FAR FLANKS (100% open front camera view!)
    const towerMat = new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.34,
      metalness: 0.42,
    });
    const buildingSlots: [number, number, number, number][] = [
      // Dramatic rear skyline behind the back avenue (bz <= -15.8)
      [-26, -18.5, 3.4, 12.5], [-21.5, -19.2, 2.8, 9.5], [-15.5, -17.2, 3.2, 13.8],
      [-10.5, -18.4, 3.6, 16.5], [-5.2, -17.4, 2.8, 11.2], [-0.4, -19.0, 3.9, 17.8],
      [4.8, -17.4, 3.1, 13.2], [10.0, -18.2, 3.2, 10.6], [16.8, -17.6, 3.5, 14.5],
      [22.4, -19.0, 3.2, 11.8], [27.5, -18.0, 3.6, 15.0],
      // Deeper second row skyline
      [-18.2, -25.2, 4.0, 15.2], [-8.0, -26.0, 4.2, 18.2], [2.4, -25.4, 4.0, 16.0],
      [13.4, -25.8, 3.8, 14.4], [24.2, -26.2, 4.1, 17.2],
      // Far East flank (well outside east avenue & behind front sightline)
      [16.8, -7.2, 3.0, 10.8], [17.4, -1.6, 2.8, 8.6], [22.2, -6.2, 3.4, 12.6],
      [22.8, 0.2, 3.0, 9.8], [26.8, -11.5, 3.2, 11.5],
      // Far West flank (well outside west outer avenue & behind front sightline)
      [-23.4, -7.2, 3.0, 10.2], [-24.0, -1.4, 2.9, 8.4], [-28.6, -5.8, 3.6, 13.0],
      [-28.2, 0.4, 3.0, 9.0],
    ];
    buildingSlots.forEach(([bx, bz, w, h], i) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
      tower.position.set(bx, h / 2 - 0.35, bz);
      tower.castShadow = true;
      tower.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.84, 0.3, w * 0.84),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#0F172A' : '#334155',
          roughness: 0.5,
        })
      );
      roof.position.y = h / 2 + 0.15;
      tower.add(roof);
      if (i % 3 === 0) {
        const antenna = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.08, 2.4, 6),
          new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#F59E0B', emissiveIntensity: 0.45 })
        );
        antenna.position.y = h / 2 + 1.3;
        tower.add(antenna);
      }
      envGroup.add(tower);
    });

    // Spawn random animated CARS cruising both directions along the asphalt avenues!
    const carPalette = ['#EF4444', '#2563EB', '#16A34A', '#F97316', '#9333EA', '#E2E8F0', '#06B6D4', '#EC4899'];
    const carStyles: ('sedan' | 'suv' | 'taxi' | 'van')[] = ['sedan', 'suv', 'taxi', 'van'];
    const laneSpecs: { axis: 'x' | 'z'; dir: 1 | -1; laneCoord: number; count: number; minB: number; maxB: number }[] = [
      // Front avenue (highly visible right in front of the board!)
      { axis: 'x', dir: 1, laneCoord: CITY_AVE_FRONT_Z + CITY_LANE_OFFSET, count: 3, minB: -42, maxB: 42 },
      { axis: 'x', dir: -1, laneCoord: CITY_AVE_FRONT_Z - CITY_LANE_OFFSET, count: 3, minB: -42, maxB: 42 },
      // Back avenue
      { axis: 'x', dir: 1, laneCoord: CITY_AVE_BACK_Z + CITY_LANE_OFFSET, count: 2, minB: -42, maxB: 42 },
      { axis: 'x', dir: -1, laneCoord: CITY_AVE_BACK_Z - CITY_LANE_OFFSET, count: 2, minB: -42, maxB: 42 },
      // East avenue
      { axis: 'z', dir: 1, laneCoord: CITY_AVE_EAST_X - CITY_LANE_OFFSET, count: 2, minB: -42, maxB: 42 },
      { axis: 'z', dir: -1, laneCoord: CITY_AVE_EAST_X + CITY_LANE_OFFSET, count: 2, minB: -42, maxB: 42 },
      // West outer avenue
      { axis: 'z', dir: 1, laneCoord: CITY_AVE_WEST_X - CITY_LANE_OFFSET, count: 1, minB: -42, maxB: 42 },
      { axis: 'z', dir: -1, laneCoord: CITY_AVE_WEST_X + CITY_LANE_OFFSET, count: 1, minB: -42, maxB: 42 },
    ];
    let carIdx = 0;
    for (const lane of laneSpecs) {
      const span = lane.maxB - lane.minB;
      for (let k = 0; k < lane.count; k++) {
        const style = carStyles[(carIdx * 3 + k) % carStyles.length];
        const color = carPalette[(carIdx + k * 2) % carPalette.length];
        const car = buildCityCar(color, style);
        const startPos = lane.minB + ((k + Math.random() * 0.45) / lane.count) * span;
        const speed = 3.9 + Math.random() * 2.9;
        if (lane.axis === 'x') {
          car.position.set(startPos, CITY_ROAD_TOP_Y, lane.laneCoord);
          car.rotation.y = lane.dir === 1 ? 0 : Math.PI;
        } else {
          car.position.set(lane.laneCoord, CITY_ROAD_TOP_Y, startPos);
          car.rotation.y = lane.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
        }
        envGroup.add(car);
        cityTraffic.cars.push({
          group: car,
          axis: lane.axis,
          dir: lane.dir,
          laneCoord: lane.laneCoord,
          pos: startPos,
          speed,
          minBound: lane.minB,
          maxBound: lane.maxB,
        });
        carIdx++;
      }
    }

    // Spawn articulated WALKING PEDESTRIANS on all raised sidewalks (səki)!
    const shirtColors = ['#DC2626', '#2563EB', '#F59E0B', '#10B981', '#8B5CF6', '#EC4899', '#F8FAFC', '#0EA5E9'];
    const pantsColors = ['#1E293B', '#334155', '#1E3A8A', '#44403C', '#3F6212'];
    const skinColors = ['#F1C27D', '#E0AC69', '#C68642', '#FFDBAC'];
    const hairColors = ['#1C1917', '#451A03', '#78350F', '#D97706'];

    const walkPaths: { axis: 'x' | 'z'; walkCoord: number; count: number; minB: number; maxB: number }[] = [
      // Front inner & outer sidewalks (clearly visible walking right beside the board!)
      { axis: 'x', walkCoord: CITY_AVE_FRONT_Z - roadHalf - 0.62, count: 6, minB: -16.2, maxB: 9.4 },
      { axis: 'x', walkCoord: CITY_AVE_FRONT_Z + roadHalf + 0.62, count: 6, minB: -16.2, maxB: 9.4 },
      // East inner & outer sidewalks
      { axis: 'z', walkCoord: CITY_AVE_EAST_X - roadHalf - 0.62, count: 4, minB: -9.4, maxB: 9.4 },
      { axis: 'z', walkCoord: CITY_AVE_EAST_X + roadHalf + 0.62, count: 4, minB: -9.4, maxB: 9.4 },
      // Back inner & outer sidewalks
      { axis: 'x', walkCoord: CITY_AVE_BACK_Z + roadHalf + 0.62, count: 4, minB: -16.2, maxB: 9.4 },
      { axis: 'x', walkCoord: CITY_AVE_BACK_Z - roadHalf - 0.62, count: 4, minB: -16.2, maxB: 9.4 },
      // West outer sidewalk
      { axis: 'z', walkCoord: CITY_AVE_WEST_X - roadHalf - 0.62, count: 3, minB: -9.4, maxB: 9.4 },
    ];
    let pedIdx = 0;
    for (const wp of walkPaths) {
      const span = wp.maxB - wp.minB;
      for (let k = 0; k < wp.count; k++) {
        const pedMesh = buildCityPedestrian(
          shirtColors[pedIdx % shirtColors.length],
          pantsColors[(pedIdx * 2) % pantsColors.length],
          skinColors[pedIdx % skinColors.length],
          hairColors[(pedIdx * 3) % hairColors.length]
        );
        const dir: 1 | -1 = k % 2 === 0 ? 1 : -1;
        const startPos = wp.minB + ((k + 0.25 + Math.random() * 0.45) / wp.count) * span;
        const speed = 0.95 + Math.random() * 0.72;
        if (wp.axis === 'x') {
          pedMesh.group.position.set(startPos, CITY_SIDEWALK_TOP_Y, wp.walkCoord);
          pedMesh.group.rotation.y = dir === 1 ? 0 : Math.PI;
        } else {
          pedMesh.group.position.set(wp.walkCoord, CITY_SIDEWALK_TOP_Y, startPos);
          pedMesh.group.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
        }
        envGroup.add(pedMesh.group);
        cityTraffic.peds.push({
          ...pedMesh,
          axis: wp.axis,
          dir,
          walkCoord: wp.walkCoord,
          pos: startPos,
          speed,
          phase: Math.random() * Math.PI * 2,
          minBound: wp.minB,
          maxBound: wp.maxB,
        });
        pedIdx++;
      }
    }
  } else if (mapId === 'foothill' || mapId === 'snow') {
    const isSnow = mapId === 'snow';
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const dist = 20.5 + (i % 3) * 4.5;
      const h = 8.5 + (i % 4) * 3.5;
      const r = 5.8 + (i % 3) * 1.4;
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        new THREE.MeshStandardMaterial({
          color: isSnow ? '#64748B' : '#2D6A4F',
          roughness: 0.92,
          flatShading: true,
        })
      );
      peak.position.set(Math.cos(ang) * dist, h / 2 - 0.35, Math.sin(ang) * dist);
      envGroup.add(peak);
      if (isSnow) {
        const snowCap = new THREE.Mesh(
          new THREE.ConeGeometry(r * 0.46, h * 0.44, 7),
          new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.72, flatShading: true })
        );
        snowCap.position.y = h * 0.3;
        peak.add(snowCap);
      }
    }
    // Instanced multi-tier pines with trunks
    const treeCount = 48;
    const coneGeo = new THREE.ConeGeometry(0.72, 2.4, 6);
    const coneMat = new THREE.MeshStandardMaterial({
      color: isSnow ? '#E2E8F0' : '#15803D',
      roughness: 0.88,
      flatShading: true,
    });
    const inst = new THREE.InstancedMesh(coneGeo, coneMat, treeCount);
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.9, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.95 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2;
      const dist = ringRadiusMin + ((i * 3.7) % 6.5);
      const scale = 0.85 + ((i * 11) % 5) * 0.12;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      if (isNearPrison(tx, tz, 4.6)) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0.01, 0.01, 0.01);
      } else {
        _dummy.position.set(tx, scale * 1.45 - 0.25, tz);
        _dummy.scale.set(scale, scale, scale);
      }
      _dummy.rotation.y = ang;
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
      _tempColor.set(isSnow ? (i % 2 === 0 ? '#CBD5E1' : '#E2E8F0') : i % 2 === 0 ? '#166534' : '#15803D');
      inst.setColorAt(i, _tempColor);
      if (isNearPrison(tx, tz, 4.6)) {
        _dummy.position.set(0, -100, 0);
      } else {
        _dummy.position.set(tx, scale * 0.25 - 0.25, tz);
      }
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    trunkInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    envGroup.add(inst, trunkInst);
  } else if (mapId === 'desert') {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const dist = 19.5 + (i % 2) * 5;
      const pyr = new THREE.Mesh(
        new THREE.ConeGeometry(4.6, 6.2 + (i % 2) * 2.5, 4),
        new THREE.MeshStandardMaterial({ color: '#B46924', roughness: 0.92, flatShading: true })
      );
      pyr.rotation.y = Math.PI / 4 + ang;
      pyr.position.set(Math.cos(ang) * dist, 2.7, Math.sin(ang) * dist);
      envGroup.add(pyr);
    }
    // Small oasis pond on one side
    const oasis = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.0, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.12, metalness: 0.35 })
    );
    oasis.position.set(-14.2, -0.25, -4);
    envGroup.add(oasis);

    const cactiMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.85 });
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const dist = ringRadiusMin + ((i * 2.9) % 5.5);
      const cx = Math.cos(ang) * dist;
      const cz = Math.sin(ang) * dist;
      if (isNearPrison(cx, cz, 4.7)) continue;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.8, 8), cactiMat);
      c.position.set(cx, 0.55, cz);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 8), cactiMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(0.32, 0.25, 0);
      c.add(arm);
      envGroup.add(c);
    }
  } else if (mapId === 'coast') {
    const foam = new THREE.Mesh(
      new THREE.RingGeometry(12.2, 13.4, 48),
      new THREE.MeshBasicMaterial({ color: '#E0F2FE', side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = -0.3;
    envGroup.add(foam);

    const sand = new THREE.Mesh(
      new THREE.CylinderGeometry(12.4, 13.1, 0.6, 40),
      new THREE.MeshStandardMaterial({ color: '#EED28E', roughness: 0.96 })
    );
    sand.position.y = -0.26;
    sand.receiveShadow = true;
    envGroup.add(sand);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 11.4;
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (isNearPrison(px, pz, 4.4)) continue;
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.24, 2.7, 7),
        new THREE.MeshStandardMaterial({ color: '#854D0E', roughness: 0.92 })
      );
      trunk.position.y = 1.25;
      palm.add(trunk);
      const leafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.72 });
      for (let l = 0; l < 6; l++) {
        const la = (l / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.45), leafMat);
        leaf.position.set(Math.cos(la) * 0.62, 2.55, Math.sin(la) * 0.62);
        leaf.rotation.y = -la + Math.PI / 2;
        leaf.rotation.x = 0.3;
        palm.add(leaf);
      }
      palm.position.set(px, -0.02, pz);
      envGroup.add(palm);
    }
  } else if (mapId === 'volcano') {
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#F97316',
      emissive: '#EA580C',
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });
    const ringLava = new THREE.Mesh(new THREE.RingGeometry(11.1, 14.2, 40), lavaMat);
    ringLava.rotation.x = -Math.PI / 2;
    ringLava.position.y = -0.3;
    envGroup.add(ringLava);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = 17.5 + (i % 3) * 4;
      const h = 7.5 + (i % 4) * 3.2;
      const rock = new THREE.Mesh(
        new THREE.ConeGeometry(4.6, h, 6),
        new THREE.MeshStandardMaterial({ color: '#1C1917', roughness: 0.95, flatShading: true })
      );
      rock.position.set(Math.cos(ang) * dist, h / 2 - 0.35, Math.sin(ang) * dist);
      const crater = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 0.42, 8), lavaMat);
      crater.position.y = h * 0.42;
      rock.add(crater);
      envGroup.add(rock);
    }
  }
}

interface HopStep {
  toPos: number;
  kind: 'dice' | 'bonus' | 'jail' | 'teleport' | 'swap';
  pauseBeforeMs?: number;
}

interface TokenAnim {
  group: THREE.Group;
  color: string;
  token: MonopolyTokenId;
  visualPos: number;
  queue: HopStep[];
  waitUntil: number;
  hopping: boolean;
  hopStart: number;
  hopFrom: number;
  hopTo: number;
  hopDuration: number;
}

interface PendingMove {
  playerId: string;
  startAfterMs: number;
  steps: HopStep[];
}

export function MonopolyBoard3D({
  state,
  mapId,
  activePlayerId,
  pickMode = null,
  onTileClick,
  onAnimBusyChange,
  onHopTick,
  onDiceLand,
}: MonopolyBoard3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  const mapRef = useRef(mapId);
  const activePlayerRef = useRef(activePlayerId);
  const onTileClickRef = useRef(onTileClick);
  const onAnimBusyRef = useRef(onAnimBusyChange);
  const onHopTickRef = useRef(onHopTick);
  const onDiceLandRef = useRef(onDiceLand);

  stateRef.current = state;
  mapRef.current = mapId;
  activePlayerRef.current = activePlayerId;
  onTileClickRef.current = onTileClick;
  onAnimBusyRef.current = onAnimBusyChange;
  onHopTickRef.current = onHopTick;
  onDiceLandRef.current = onDiceLand;

  const syncFnsRef = useRef<{
    syncState: (s: MonopolyState, activeId: string | null) => void;
    syncMap: (m: MonopolyMapId) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Tilted 3D perspective camera (frames board AND 3D prison cleanly!)
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.5, 220);
    camera.position.set(-0.8, 16.6, 22.8);
    camera.lookAt(-0.8, 0.25, 0.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(-0.8, 0.25, 0.4);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 11.5;
    controls.maxDistance = 36;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.update();

    // Calibrated studio 3-point warm/cool rig (no blown-out whites!)
    const keyLight = new THREE.DirectionalLight('#FFF1D6', 1.48);
    keyLight.position.set(12, 23, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    const sd = 13.5;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#BFE0FF', '#334155', 0.65);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.42);
    rimLight.position.set(-14, 11, -16);
    scene.add(rimLight);

    // Environment container + city traffic actors + dedicated 3D Prison compound
    const envGroup = new THREE.Group();
    const envTextures: THREE.Texture[] = [];
    const cityTraffic: CityTrafficState = { cars: [], peds: [] };
    scene.add(envGroup);
    const prisonObj = build3DPrison(maxAniso);
    scene.add(prisonObj.group);

    // Luxury dark beveled wooden/stone board plinth + brass corner caps
    const boardSpan = BOARD_SIDE_COUNT * TILE_PITCH + 0.9;
    const boardRimMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.48,
      metalness: 0.25,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(boardSpan, 0.62, boardSpan), boardRimMat);
    plinth.position.y = -0.06;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    scene.add(plinth);

    const trimSpan = boardSpan + 0.16;
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#D97706',
      roughness: 0.3,
      metalness: 0.72,
    });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(trimSpan, 0.1, trimSpan), goldTrimMat);
    trim.position.y = -0.28;
    scene.add(trim);

    // Center inlay felt/arena with procedural themed artwork
    const innerSpan = (BOARD_SIDE_COUNT - 2) * TILE_PITCH;
    const centerFeltMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.85,
      metalness: 0.05,
    });
    const centerFelt = new THREE.Mesh(new THREE.BoxGeometry(innerSpan, 0.08, innerSpan), centerFeltMat);
    centerFelt.position.y = 0.26;
    centerFelt.receiveShadow = true;
    scene.add(centerFelt);

    // Tile meshes + raycast targets
    const tileMeshes: THREE.Mesh[] = [];
    const tileTextures: THREE.CanvasTexture[] = [];
    const tileGeo = new THREE.BoxGeometry(TILE_PITCH - 0.05, 0.12, TILE_PITCH - 0.05);
    const tileSideMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.65 });

    const rebuildTiles = (tiles: MonopolyState['tiles']) => {
      for (const m of tileMeshes) scene.remove(m);
      for (const tx of tileTextures) tx.dispose();
      tileMeshes.length = 0;
      tileTextures.length = 0;

      for (const tile of tiles) {
        const tex = createTileTexture(tile, maxAniso);
        tileTextures.push(tex);
        const topMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.68,
          metalness: 0.04,
        });
        const mesh = new THREE.Mesh(tileGeo, [
          tileSideMat,
          tileSideMat,
          topMat,
          tileSideMat,
          tileSideMat,
          tileSideMat,
        ]);
        const pos = tileCenterWorld(tile.index, _vec3A);
        mesh.position.set(pos.x, TILE_TOP_Y - 0.06, pos.z);
        mesh.receiveShadow = true;
        mesh.userData.tileIndex = tile.index;
        scene.add(mesh);
        tileMeshes.push(mesh);
      }
    };

    // Active highlight halo ring beneath current player's token
    const haloRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.66, 28),
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      })
    );
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = TILE_TOP_Y + 0.03;
    haloRing.visible = false;
    scene.add(haloRing);

    // 3D center dice pair
    const dieRestY = 0.99;
    const die1 = buildDieMesh(maxAniso);
    die1.position.set(-1.18, dieRestY, 0);
    const die2 = buildDieMesh(maxAniso);
    die2.position.set(1.18, dieRestY, 0);
    scene.add(die1, die2);

    // Snowfall particles (visible only on snow map)
    const snowGeo = new THREE.BufferGeometry();
    const snowCount = 320;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 46;
      snowPositions[i * 3 + 1] = Math.random() * 18 + 1;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.25, transparent: true, opacity: 0.85 })
    );
    snowPoints.visible = false;
    scene.add(snowPoints);

    // Dynamic buildings, traps & tokens tracking
    const propMeshes = new Map<number, { sig: string; group: THREE.Group }>();
    const trapMeshes = new Map<number, { ownerId: string; group: THREE.Group }>();
    const tokenAnims = new Map<string, TokenAnim>();
    const pendingMoves: PendingMove[] = [];
    let prevBoardSig = '';
    let prevRollCount = -1;
    let prevMoveSeq = -1;
    let diceTumbleStart = 0;
    let diceTumbleEnd = 0;
    let diceRestUntil = 0;
    let diceLandFired = true;
    let lastBusySent = false;

    const applyMap = (mId: MonopolyMapId) => {
      const cfg = ENV_CONFIGS[mId];
      scene.background = new THREE.Color(cfg.sky);
      scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogDensity);
      keyLight.color.set(cfg.keyColor);
      keyLight.intensity = cfg.keyIntensity;
      hemiLight.color.set(cfg.hemiSky);
      hemiLight.groundColor.set(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      snowPoints.visible = mId === 'snow';
      populateEnvironment(envGroup, mId, centerFeltMat, boardRimMat, maxAniso, envTextures, cityTraffic);
    };

    const syncState = (s: MonopolyState, activeId: string | null) => {
      const boardSig = s.tiles.map((t) => `${t.kind}:${t.stepDelta ?? 0}:${t.districtColor ?? ''}`).join('|');
      if (boardSig !== prevBoardSig) {
        prevBoardSig = boardSig;
        rebuildTiles(s.tiles);
      }

      // Sync 3D buildings
      const activeTileSet = new Set<number>();
      for (const [k, prop] of Object.entries(s.properties)) {
        const idx = Number(k);
        activeTileSet.add(idx);
        const owner = s.players.find((p) => p.id === prop.ownerId);
        const ownerColor = owner?.color ?? '#2563EB';
        const isMarket = prop.category === 'market' && Boolean(prop.marketTier);
        const sig = `${prop.ownerId}|${ownerColor}|${prop.category ?? 'building'}|${prop.marketTier ?? ''}|${prop.buildingType}|${prop.perks.join(',')}`;
        const existing = propMeshes.get(idx);
        if (!existing || existing.sig !== sig) {
          if (existing) scene.remove(existing.group);
          const group = isMarket && prop.marketTier
            ? build3DMarket(prop.marketTier, ownerColor)
            : build3DProperty(prop.buildingType, prop.perks, ownerColor);
          const pPos = tileCenterWorld(idx, _vec3A);
          const { side } = getTileGridCoords(idx);
          const ox = side === 'left' ? -0.06 : side === 'right' ? 0.06 : 0;
          const oz = side === 'top' ? -0.06 : side === 'bottom' ? 0.06 : 0;
          group.position.set(pPos.x + ox, TILE_TOP_Y, pPos.z + oz);
          scene.add(group);
          propMeshes.set(idx, { sig, group });
        }
      }
      for (const [idx, entry] of propMeshes.entries()) {
        if (!activeTileSet.has(idx)) {
          scene.remove(entry.group);
          propMeshes.delete(idx);
        }
      }

      // Sync 3D Bear Traps (Ayı Qapanı) placed on board tiles
      const activeTrapSet = new Set<number>();
      for (const [k, ownerId] of Object.entries(s.traps ?? {})) {
        const idx = Number(k);
        activeTrapSet.add(idx);
        const existing = trapMeshes.get(idx);
        if (!existing || existing.ownerId !== ownerId) {
          if (existing) scene.remove(existing.group);
          const ownerColor = s.players.find((p) => p.id === ownerId)?.color ?? '#EF4444';
          const trapGroup = build3DBearTrap(ownerColor);
          const tPos = tileCenterWorld(idx, _vec3A);
          trapGroup.position.set(tPos.x, TILE_TOP_Y, tPos.z);
          scene.add(trapGroup);
          trapMeshes.set(idx, { ownerId, group: trapGroup });
        }
      }
      for (const [idx, entry] of trapMeshes.entries()) {
        if (!activeTrapSet.has(idx)) {
          scene.remove(entry.group);
          trapMeshes.delete(idx);
        }
      }

      // Sync 3D player tokens
      const presentIds = new Set<string>();
      for (const p of s.players) {
        if (p.bankrupt) continue;
        presentIds.add(p.id);
        let entry = tokenAnims.get(p.id);
        if (!entry || entry.color !== p.color || entry.token !== p.token) {
          if (entry) scene.remove(entry.group);
          const group = buildTokenMesh(p.token, p.color);
          const pos = tileCenterWorld(p.pos, _vec3A);
          group.position.set(pos.x, TILE_TOP_Y, pos.z);
          scene.add(group);
          entry = {
            group,
            color: p.color,
            token: p.token,
            visualPos: p.pos,
            queue: [],
            waitUntil: 0,
            hopping: false,
            hopStart: 0,
            hopFrom: p.pos,
            hopTo: p.pos,
            hopDuration: 240,
          };
          tokenAnims.set(p.id, entry);
        }
      }
      for (const [id, entry] of tokenAnims.entries()) {
        if (!presentIds.has(id)) {
          scene.remove(entry.group);
          tokenAnims.delete(id);
        }
      }

      const now = performance.now();

      // Trigger 3D dice tumble FIRST when rollCount advances (tokens wait!)
      let triggeredDiceThisSync = false;
      if (s.rollCount > prevRollCount && s.lastDice) {
        const isFirst = prevRollCount === -1;
        prevRollCount = s.rollCount;
        if (!isFirst) {
          diceTumbleStart = now;
          diceTumbleEnd = now + 980;
          diceRestUntil = now + 1480; // Full 500ms motionless rest showing exact rolled value!
          diceLandFired = false;
          triggeredDiceThisSync = true;
        }
      } else if (prevRollCount === -1) {
        prevRollCount = s.rollCount;
      }

      // Queue animated hop segments — ALWAYS waiting until dice stop completely!
      if (s.moveSeq > prevMoveSeq && s.lastMove) {
        const isFirstSync = prevMoveSeq === -1;
        prevMoveSeq = s.moveSeq;
        if (!isFirstSync) {
          const mv = s.lastMove;
          const entry = tokenAnims.get(mv.playerId);
          if (entry) {
            const segments: MonopolyMoveSegment[] = mv.segments?.length
              ? mv.segments
              : [{ fromPos: mv.fromPos, toPos: mv.toPos, steps: mv.steps, kind: mv.kind }];

            const hopSteps: HopStep[] = [];
            let cursor = entry.visualPos;
            segments.forEach((seg, segIdx) => {
              if (seg.kind === 'jail' || seg.kind === 'teleport' || seg.kind === 'swap' || seg.steps === 0) {
                hopSteps.push({
                  toPos: seg.toPos,
                  kind: seg.kind,
                  pauseBeforeMs: segIdx > 0 ? 480 : 0,
                });
                cursor = seg.toPos;
              } else {
                const dir = seg.steps > 0 ? 1 : -1;
                const count = Math.min(Math.abs(seg.steps), 16);
                for (let i = 0; i < count; i++) {
                  cursor = ((cursor + dir) % BOARD_SIZE + BOARD_SIZE) % BOARD_SIZE;
                  hopSteps.push({
                    toPos: cursor,
                    kind: seg.kind,
                    pauseBeforeMs: segIdx > 0 && i === 0 ? 460 : 0,
                  });
                }
                if (cursor !== seg.toPos) {
                  hopSteps.push({ toPos: seg.toPos, kind: seg.kind });
                  cursor = seg.toPos;
                }
              }
            });

            if (triggeredDiceThisSync || now < diceRestUntil) {
              pendingMoves.push({
                playerId: mv.playerId,
                startAfterMs: diceRestUntil,
                steps: hopSteps,
              });
            } else {
              entry.queue.push(...hopSteps);
            }
          }
          // Simultaneously animate the OTHER player during a Swap!
          if (mv.swapWith) {
            const otherEntry = tokenAnims.get(mv.swapWith.playerId);
            if (otherEntry) {
              otherEntry.queue.push({ toPos: mv.swapWith.toPos, kind: 'swap' });
            }
          }
        }
      } else if (prevMoveSeq === -1) {
        prevMoveSeq = s.moveSeq;
      }

      // Immediately report busy if dice or move queued so UI/bots never jump ahead
      const hasBusy =
        now < diceRestUntil ||
        pendingMoves.length > 0 ||
        Array.from(tokenAnims.values()).some((e) => e.hopping || e.queue.length > 0);
      if (hasBusy !== lastBusySent) {
        lastBusySent = hasBusy;
        onAnimBusyRef.current?.(hasBusy);
      }

      // Halo under active player's token
      const activeEntry = activeId ? tokenAnims.get(activeId) : null;
      haloRing.visible = Boolean(activeEntry && s.phase === 'PLAYING');
    };

    applyMap(mapRef.current);
    syncState(stateRef.current, activePlayerRef.current);
    syncFnsRef.current = { syncState, syncMap: applyMap };

    // Raycast click on board tiles
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0 && typeof hits[0].object.userData.tileIndex === 'number') {
        onTileClickRef.current?.(hits[0].object.userData.tileIndex);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(() => {
      const nw = Math.max(container.clientWidth, 1);
      const nh = Math.max(container.clientHeight, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function animate() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const now = performance.now();
      const curState = stateRef.current;

      controls.update();

      // 1) Release queued token moves ONLY after dice completely finish stopping & resting!
      for (let i = pendingMoves.length - 1; i >= 0; i--) {
        const pm = pendingMoves[i];
        if (now >= pm.startAfterMs) {
          const entry = tokenAnims.get(pm.playerId);
          if (entry) {
            entry.queue.push(...pm.steps);
          }
          pendingMoves.splice(i, 1);
        }
      }

      // 2) Advance token hop animations + spread idle tokens (jailed tokens teleport inside 3D Prison!)
      const tileOccupancy = new Map<number, string[]>();
      const jailOccupancy: string[] = [];
      let anyMoving = false;
      for (const p of curState.players) {
        if (p.bankrupt) continue;
        const e = tokenAnims.get(p.id);
        if (!e) continue;
        if (!e.hopping && e.queue.length > 0 && now >= e.waitUntil) {
          const next = e.queue[0];
          if (next.pauseBeforeMs && next.pauseBeforeMs > 0) {
            e.waitUntil = now + next.pauseBeforeMs;
            next.pauseBeforeMs = 0;
          } else {
            e.queue.shift();
            e.hopping = true;
            e.hopFrom = e.visualPos;
            e.hopTo = next.toPos;
            e.hopStart = now;
            e.hopDuration = next.kind === 'jail' ? 540 : e.queue.length > 8 ? 195 : 240;
            // Remember if this hop is teleporting directly into the 3D prison
            e.group.userData.hoppingToPrison = next.kind === 'jail';
          }
        }
        if (e.hopping || e.queue.length > 0) {
          anyMoving = true;
        } else if (p.inJail) {
          jailOccupancy.push(p.id);
        } else {
          const list = tileOccupancy.get(e.visualPos) ?? [];
          list.push(p.id);
          tileOccupancy.set(e.visualPos, list);
        }
      }

      // Gently pulse the prison watchtower beacon when someone is inside
      if (jailOccupancy.length > 0) {
        prisonObj.beaconMat.emissiveIntensity = 0.75 + Math.sin(now * 0.008) * 0.55;
      } else {
        prisonObj.beaconMat.emissiveIntensity = 0.3;
      }

      for (const [id, e] of tokenAnims.entries()) {
        const pObj = curState.players.find((pl) => pl.id === id);
        if (e.hopping) {
          const t = Math.min((now - e.hopStart) / e.hopDuration, 1);
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          tileCenterWorld(e.hopFrom, _vec3A);
          if (e.group.userData.hoppingToPrison) {
            _vec3B.set(PRISON_WORLD_X, PRISON_FLOOR_Y, PRISON_WORLD_Z + 0.7);
          } else {
            tileCenterWorld(e.hopTo, _vec3B);
          }
          e.group.position.x = THREE.MathUtils.lerp(_vec3A.x, _vec3B.x, ease);
          e.group.position.z = THREE.MathUtils.lerp(_vec3A.z, _vec3B.z, ease);
          const arcH = e.group.userData.hoppingToPrison ? 4.5 : Math.abs(e.hopTo - e.hopFrom) > 2 ? 2.4 : 1.15;
          e.group.position.y = THREE.MathUtils.lerp(_vec3A.y, _vec3B.y, ease) + Math.sin(t * Math.PI) * arcH;
          e.group.scale.set(
            1 - Math.sin(t * Math.PI) * 0.08,
            1 + Math.sin(t * Math.PI) * 0.14,
            1 - Math.sin(t * Math.PI) * 0.08
          );
          if (t >= 1) {
            e.hopping = false;
            e.visualPos = e.hopTo;
            e.group.userData.hoppingToPrison = false;
            e.group.scale.set(1, 1, 1);
            onHopTickRef.current?.();
          }
        } else if (pObj?.inJail) {
          const jIdx = Math.max(0, jailOccupancy.indexOf(id));
          const jOffX = (jIdx % 2 === 0 ? -0.75 : 0.75) * (jailOccupancy.length > 1 ? 1 : 0);
          const jOffZ = jIdx >= 2 ? 1.1 : 0.65;
          const tx = PRISON_WORLD_X + jOffX;
          const tz = PRISON_WORLD_Z + jOffZ;
          e.group.position.x = THREE.MathUtils.damp(e.group.position.x, tx, 10, dt);
          e.group.position.z = THREE.MathUtils.damp(e.group.position.z, tz, 10, dt);
          e.group.position.y = THREE.MathUtils.damp(e.group.position.y, PRISON_FLOOR_Y + 0.04, 12, dt);
          e.group.scale.lerp(_vec3B.set(1, 1, 1), Math.min(1, dt * 10));
        } else {
          const occ = tileOccupancy.get(e.visualPos) ?? [id];
          const slotIdx = Math.max(0, occ.indexOf(id));
          const offsetAngle = (slotIdx / Math.max(1, occ.length)) * Math.PI * 2;
          const offsetRad = occ.length > 1 ? 0.34 : 0;
          tileCenterWorld(e.visualPos, _vec3A);
          const tx = _vec3A.x + Math.cos(offsetAngle) * offsetRad;
          const tz = _vec3A.z + Math.sin(offsetAngle) * offsetRad;
          e.group.position.x = THREE.MathUtils.damp(e.group.position.x, tx, 10, dt);
          e.group.position.z = THREE.MathUtils.damp(e.group.position.z, tz, 10, dt);
          e.group.position.y = THREE.MathUtils.damp(e.group.position.y, TILE_TOP_Y + 0.02, 12, dt);
          e.group.scale.lerp(_vec3B.set(1, 1, 1), Math.min(1, dt * 10));
        }

        if (id === activePlayerRef.current && haloRing.visible) {
          haloRing.position.set(
            e.group.position.x,
            pObj?.inJail && !e.hopping ? PRISON_FLOOR_Y + 0.06 : TILE_TOP_Y + 0.035,
            e.group.position.z
          );
        }
      }

      // 3) Animate 3D center dice (high tumble -> bounce -> dead-still exact numbers!)
      const dVals = curState.lastDice ?? [1, 1];
      if (now < diceTumbleEnd) {
        const dur = Math.max(1, diceTumbleEnd - diceTumbleStart);
        const u = Math.min(1, (now - diceTumbleStart) / dur);
        // Parabolic bounce arc
        const bounce = u < 0.72 ? Math.sin((u / 0.72) * Math.PI) * 2.5 : Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.55;
        const spinFade = 1 - u * 0.65;
        die1.rotation.x += dt * 16 * spinFade;
        die1.rotation.y += dt * 13 * spinFade;
        die1.position.y = dieRestY + bounce;
        die2.rotation.x += dt * 14 * spinFade;
        die2.rotation.z += dt * 17 * spinFade;
        die2.position.y = dieRestY + bounce * 0.94;
      } else {
        if (!diceLandFired) {
          diceLandFired = true;
          onDiceLandRef.current?.();
        }
        const [r1x, r1y, r1z] = getDieRotationForTop(dVals[0]);
        const [r2x, r2y, r2z] = getDieRotationForTop(dVals[1]);
        die1.rotation.x = THREE.MathUtils.damp(die1.rotation.x, nearestAngle(die1.rotation.x, r1x), 18, dt);
        die1.rotation.y = THREE.MathUtils.damp(die1.rotation.y, nearestAngle(die1.rotation.y, r1y), 18, dt);
        die1.rotation.z = THREE.MathUtils.damp(die1.rotation.z, nearestAngle(die1.rotation.z, r1z), 18, dt);
        die1.position.y = THREE.MathUtils.damp(die1.position.y, dieRestY, 16, dt);
        die2.rotation.x = THREE.MathUtils.damp(die2.rotation.x, nearestAngle(die2.rotation.x, r2x), 18, dt);
        die2.rotation.y = THREE.MathUtils.damp(die2.rotation.y, nearestAngle(die2.rotation.y, r2y), 18, dt);
        die2.rotation.z = THREE.MathUtils.damp(die2.rotation.z, nearestAngle(die2.rotation.z, r2z), 18, dt);
        die2.position.y = THREE.MathUtils.damp(die2.position.y, dieRestY, 16, dt);
      }

      // 4) Emit idle/busy transitions to React HUD + bot AI
      const isBusyNow = now < diceRestUntil || pendingMoves.length > 0 || anyMoving;
      if (isBusyNow !== lastBusySent) {
        lastBusySent = isBusyNow;
        onAnimBusyRef.current?.(isBusyNow);
      }

      // 5) Gentle falling snow on snowy mountain map
      if (snowPoints.visible) {
        const attr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let sy = attr.getY(i) - dt * 2.8;
          if (sy < 0) sy = 18;
          attr.setY(i, sy);
        }
        attr.needsUpdate = true;
      }

      // 6) Animate City Center cars driving along asphalt avenues & pedestrians walking on sidewalks
      for (const car of cityTraffic.cars) {
        car.pos += car.dir * car.speed * dt;
        if (car.dir === 1 && car.pos > car.maxBound) {
          car.pos = car.minBound;
        } else if (car.dir === -1 && car.pos < car.minBound) {
          car.pos = car.maxBound;
        }
        if (car.axis === 'x') {
          car.group.position.x = car.pos;
        } else {
          car.group.position.z = car.pos;
        }
      }
      for (const ped of cityTraffic.peds) {
        ped.pos += ped.dir * ped.speed * dt;
        if (ped.dir === 1 && ped.pos > ped.maxBound) {
          ped.pos = ped.maxBound;
          ped.dir = -1;
          ped.group.rotation.y = ped.axis === 'x' ? Math.PI : Math.PI / 2;
        } else if (ped.dir === -1 && ped.pos < ped.minBound) {
          ped.pos = ped.minBound;
          ped.dir = 1;
          ped.group.rotation.y = ped.axis === 'x' ? 0 : -Math.PI / 2;
        }
        ped.phase += dt * ped.speed * 7.2;
        const swing = Math.sin(ped.phase) * 0.48;
        ped.leftLeg.rotation.z = swing;
        ped.rightLeg.rotation.z = -swing;
        ped.leftArm.rotation.z = -swing * 0.8;
        ped.rightArm.rotation.z = swing * 0.8;
        const bob = Math.abs(Math.sin(ped.phase)) * 0.032;
        if (ped.axis === 'x') {
          ped.group.position.set(ped.pos, CITY_SIDEWALK_TOP_Y + bob, ped.walkCoord);
        } else {
          ped.group.position.set(ped.walkCoord, CITY_SIDEWALK_TOP_Y + bob, ped.pos);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      for (const tx of tileTextures) tx.dispose();
      for (const tx of envTextures) tx.dispose();
      prisonObj.signTex.dispose();
      tileGeo.dispose();
      snowGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      syncFnsRef.current = null;
    };
  }, []);

  useEffect(() => {
    syncFnsRef.current?.syncState(state, activePlayerId);
  }, [state, activePlayerId]);

  useEffect(() => {
    syncFnsRef.current?.syncMap(mapId);
  }, [mapId]);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full touch-none select-none ${pickMode ? 'cursor-crosshair' : ''}`}
    />
  );
}

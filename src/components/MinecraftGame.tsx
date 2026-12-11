import {
  ArrowLeft,
  Backpack,
  Feather,
  Hammer,
  Layers,
  LogOut,
  Moon,
  Pickaxe,
  RotateCcw,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Translations } from '../game/i18n';
import {
  BLOCK_DEFS,
  type BlockCategory,
  BlockId,
  DEFAULT_HOTBAR,
  INVENTORY_BLOCKS,
  MC_MAX_X,
  MC_MAX_Z,
  MC_MIN_X,
  MC_MIN_Z,
  MC_WORLD_SIZE_Y,
  type MinecraftEdit,
  applyWorldEdit,
  computeTntExplosionEdits,
  createMinecraftWorldData,
  getBlock,
  isBlockSolidAt,
  isInsideWorld,
  raycastVoxel,
} from '../game/minecraftCore';
import {
  buildWorldGeometries,
  createMinecraftAtlasTexture,
  getBlockSpriteUrl,
} from '../game/minecraftTextures';
import type { MinecraftPeerPos, RoomDetail } from '../game/useRoomClient';

interface MinecraftGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendEdit?: (x: number, y: number, z: number, blockId: number) => void;
  onSendPos?: (x: number, y: number, z: number, yaw: number, pitch: number) => void;
  onSubscribeEvents?: (handlers: {
    onEdited: (edits: MinecraftEdit[], actorId: string) => void;
    onPeerPos: (peer: MinecraftPeerPos) => void;
  }) => () => void;
  onRestartRoom?: () => void;
  onLeaveRoom?: () => void;
}

type SkyTimeMode = 'day' | 'sunset' | 'night';

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface RemotePeerAvatar {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  targetPos: THREE.Vector3;
  targetYaw: number;
  walkPhase: number;
  name: string;
}

const SKY_PRESETS: Record<
  SkyTimeMode,
  { sky: number; fog: number; sunColor: number; sunInt: number; hemiInt: number }
> = {
  day: {
    sky: 0x7bc8ff,
    fog: 0x9edbff,
    sunColor: 0xfff5db,
    sunInt: 1.45,
    hemiInt: 0.72,
  },
  sunset: {
    sky: 0xf4845f,
    fog: 0xf7a278,
    sunColor: 0xffba75,
    sunInt: 1.25,
    hemiInt: 0.58,
  },
  night: {
    sky: 0x101a38,
    fog: 0x16244b,
    sunColor: 0x9eb8ff,
    sunInt: 0.52,
    hemiInt: 0.35,
  },
};

function createMcAudio() {
  let ctx: AudioContext | null = null;
  const ensure = (enabled: boolean) => {
    if (!enabled || typeof window === 'undefined') return null;
    if (!ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  };
  return {
    playMine(enabled: boolean) {
      const c = ensure(enabled);
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    },
    playPlace(enabled: boolean) {
      const c = ensure(enabled);
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    },
    playExplosion(enabled: boolean) {
      const c = ensure(enabled);
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.42);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    },
  };
}

function createNameTagSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(19, 28, 51, 0.85)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 40, 12);
  ctx.fill();
  ctx.strokeStyle = '#06D6FA';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = 'bold 24px Outfit, sans-serif';
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.5, 0.38, 1);
  sprite.position.set(0, 2.15, 0);
  return sprite;
}

function buildRemotePlayerAvatar(name: string, colorIdx: number): RemotePeerAvatar {
  const shirtColors = [0x06d6fa, 0xff5a4e, 0xffd22e, 0x34d366];
  const shirtHex = shirtColors[colorIdx % shirtColors.length];

  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c29f, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a4382, roughness: 0.75 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x131c33, roughness: 0.5 });

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), skinMat);
  head.position.set(0, 1.56, 0);
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), hairMat);
  hair.position.set(0, 0.2, 0);
  head.add(hair);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), eyeMat);
  eyeL.position.set(-0.11, 0.02, -0.245);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), eyeMat);
  eyeR.position.set(0.11, 0.02, -0.245);
  head.add(eyeL, eyeR);
  group.add(head);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.26), shirtMat);
  torso.position.set(0, 1.0, 0);
  group.add(torso);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.2, 0.58, 0.22);
  armGeo.translate(0, -0.24, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.35, 1.28, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.35, 1.28, 0);
  group.add(leftArm, rightArm);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.22, 0.66, 0.24);
  legGeo.translate(0, -0.33, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.13, 0.68, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.13, 0.68, 0);
  group.add(leftLeg, rightLeg);

  group.add(createNameTagSprite(name));

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    targetPos: new THREE.Vector3(),
    targetYaw: 0,
    walkPhase: 0,
    name,
  };
}

export function MinecraftGame({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onlineRoom,
  clientId,
  onSendEdit,
  onSendPos,
  onSubscribeEvents,
  onRestartRoom,
  onLeaveRoom,
}: MinecraftGameProps) {
  const isOnline = Boolean(onlineRoom);
  const mcRoom = onlineRoom?.minecraft ?? null;
  const seed = mcRoom?.seed ?? 42026;
  const currentPlayer = onlineRoom?.players.find((p) => p.id === clientId);

  const [localSeed, setLocalSeed] = useState(() =>
    Math.floor(Math.random() * 900_000) + 10_000
  );
  const effectiveSeed = isOnline ? seed : localSeed;

  const [hotbar, setHotbar] = useState<BlockId[]>(() => [...DEFAULT_HOTBAR]);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [invCategory, setInvCategory] = useState<BlockCategory>('all');
  const [skyMode, setSkyMode] = useState<SkyTimeMode>('day');
  const [flying, setFlying] = useState(false);
  const [minedCount, setMinedCount] = useState(0);
  const [placedCount, setPlacedCount] = useState(0);
  const [targetedBlock, setTargetedBlock] = useState<BlockId | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [joystickUi, setJoystickUi] = useState<{ dx: number; dy: number }>({
    dx: 0,
    dy: 0,
  });

  const mountRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const flyingRef = useRef(flying);
  flyingRef.current = flying;
  const selectedBlockRef = useRef<BlockId>(hotbar[selectedSlot] ?? BlockId.Grass);
  selectedBlockRef.current = hotbar[selectedSlot] ?? BlockId.Grass;
  const inventoryOpenRef = useRef(inventoryOpen);
  inventoryOpenRef.current = inventoryOpen;
  const skyModeRef = useRef(skyMode);
  skyModeRef.current = skyMode;

  const audioRef = useRef<ReturnType<typeof createMcAudio> | null>(null);
  if (!audioRef.current) audioRef.current = createMcAudio();

  const worldRef = useRef<Uint8Array | null>(null);
  const rebuildWorldRef = useRef<(() => void) | null>(null);
  const spawnParticlesRef = useRef<
    ((x: number, y: number, z: number, colorHex: string, count?: number) => void) | null
  >(null);
  const mineActionRef = useRef<(() => void) | null>(null);
  const placeActionRef = useRef<(() => void) | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const joyMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const peerAvatarsRef = useRef<Map<string, RemotePeerAvatar>>(new Map());
  const sceneRef = useRef<THREE.Scene | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const playerStateRef = useRef({
    x: 0.5,
    y: 12,
    z: 0.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.15,
    onGround: false,
    swingTime: 0,
  });

  // Reset local stats when seed changes (restart)
  useEffect(() => {
    if (!isOnline) {
      setMinedCount(0);
      setPlacedCount(0);
    }
  }, [effectiveSeed, isOnline]);

  // Apply sky preset dynamically
  useEffect(() => {
    const scene = sceneRef.current;
    const sun = sunLightRef.current;
    const hemi = hemiLightRef.current;
    if (!scene || !sun || !hemi) return;
    const p = SKY_PRESETS[skyMode];
    scene.background = new THREE.Color(p.sky);
    scene.fog = new THREE.Fog(p.fog, 24, 62);
    sun.color.setHex(p.sunColor);
    sun.intensity = p.sunInt;
    hemi.intensity = p.hemiInt;
  }, [skyMode]);

  // Keep peer avatar list synced with room players
  const onlinePlayersKey = onlineRoom?.players.map((p) => `${p.id}:${p.name}`).join('|') ?? '';
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !onlineRoom) return;
    const activeIds = new Set(onlineRoom.players.map((p) => p.id));

    for (const [pid, avatar] of peerAvatarsRef.current.entries()) {
      if (!activeIds.has(pid) || pid === clientId) {
        scene.remove(avatar.group);
        peerAvatarsRef.current.delete(pid);
      }
    }

    onlineRoom.players.forEach((p, idx) => {
      if (p.id === clientId) return;
      if (!peerAvatarsRef.current.has(p.id)) {
        const avatar = buildRemotePlayerAvatar(p.name, idx);
        const sp = playerStateRef.current;
        avatar.targetPos.set(sp.x + idx * 1.2, sp.y, sp.z + 1.5);
        avatar.group.position.copy(avatar.targetPos);
        scene.add(avatar.group);
        peerAvatarsRef.current.set(p.id, avatar);
      }
    });
  }, [onlinePlayersKey, clientId, onlineRoom]);

  // Subscribe to real-time edits & peer positions in multiplayer
  useEffect(() => {
    if (!isOnline || !onSubscribeEvents) return;
    return onSubscribeEvents({
      onEdited: (edits, actorId) => {
        const blocks = worldRef.current;
        if (!blocks || edits.length === 0) return;
        for (const e of edits) {
          const prev = getBlock(blocks, e.x, e.y, e.z);
          applyWorldEdit(blocks, e);
          if (actorId !== clientId && prev !== e.blockId) {
            const hex =
              e.blockId === BlockId.Air
                ? BLOCK_DEFS[prev]?.accentHex ?? '#8B5A3C'
                : BLOCK_DEFS[e.blockId as BlockId]?.accentHex ?? '#59B444';
            spawnParticlesRef.current?.(e.x + 0.5, e.y + 0.5, e.z + 0.5, hex, 7);
          }
        }
        rebuildWorldRef.current?.();
      },
      onPeerPos: (peer) => {
        if (peer.clientId === clientId) return;
        const avatar = peerAvatarsRef.current.get(peer.clientId);
        if (avatar) {
          avatar.targetPos.set(peer.x, peer.y, peer.z);
          avatar.targetYaw = peer.yaw;
        }
      },
    });
  }, [isOnline, clientId, onSubscribeEvents]);

  // Main Three.js Scene + Physics Loop
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    mount.innerHTML = '';
    mount.appendChild(canvas);

    // Probe software WebGL (Three.js skill guardrail)
    let isSoftwareGl = false;
    try {
      const probeGl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      const dbg = probeGl?.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg && probeGl ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(mount.clientWidth || 360, mount.clientHeight || 640, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const preset = SKY_PRESETS[skyModeRef.current];
    scene.background = new THREE.Color(preset.sky);
    scene.fog = new THREE.Fog(preset.fog, 24, 62);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.42;

    const hemi = new THREE.HemisphereLight(0xdff2ff, 0x455a3b, preset.hemiInt);
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const sun = new THREE.DirectionalLight(preset.sunColor, preset.sunInt);
    sun.position.set(18, 34, 14);
    scene.add(sun);
    sunLightRef.current = sun;

    const camera = new THREE.PerspectiveCamera(
      72,
      (mount.clientWidth || 360) / Math.max(1, mount.clientHeight || 640),
      0.1,
      140
    );
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    // Held first-person voxel cube preview attached to camera
    const heldGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const heldMat = new THREE.MeshStandardMaterial({
      color: 0x59b444,
      roughness: 0.72,
    });
    const heldMesh = new THREE.Mesh(heldGeo, heldMat);
    heldMesh.position.set(0.36, -0.32, -0.52);
    heldMesh.rotation.set(0.22, -0.55, 0.1);
    camera.add(heldMesh);

    // Generate deterministic terrain & apply any existing multiplayer edits
    const worldData = createMinecraftWorldData(effectiveSeed);
    if (isOnline && mcRoom?.edits) {
      for (const edit of mcRoom.edits) {
        applyWorldEdit(worldData.blocks, edit);
      }
    }
    worldRef.current = worldData.blocks;
    playerStateRef.current = {
      x: worldData.spawn.x,
      y: worldData.spawn.y,
      z: worldData.spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: -0.18,
      onGround: false,
      swingTime: 0,
    };

    const atlasTexture = createMinecraftAtlasTexture();
    const opaqueMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
    });
    const translucentMat = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const opaqueMesh = new THREE.Mesh(new THREE.BufferGeometry(), opaqueMat);
    const translucentMesh = new THREE.Mesh(new THREE.BufferGeometry(), translucentMat);
    scene.add(opaqueMesh, translucentMesh);

    const rebuildWorld = () => {
      if (!worldRef.current) return;
      const { opaqueGeo, translucentGeo } = buildWorldGeometries(worldRef.current);
      opaqueMesh.geometry.dispose();
      translucentMesh.geometry.dispose();
      opaqueMesh.geometry = opaqueGeo;
      translucentMesh.geometry = translucentGeo;
    };
    rebuildWorld();
    rebuildWorldRef.current = rebuildWorld;

    // Target outline wireframe box
    const wireGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008));
    const wireMat = new THREE.LineBasicMaterial({ color: 0x0b1120 });
    const targetBox = new THREE.LineSegments(wireGeo, wireMat);
    targetBox.visible = false;
    scene.add(targetBox);

    // Particle pool for mining/explosions
    const partGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const particles: ParticleItem[] = [];
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(
        partGeo,
        new THREE.MeshLambertMaterial({ color: 0xffffff })
      );
      m.visible = false;
      scene.add(m);
      particles.push({
        mesh: m,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        active: false,
      });
    }

    const spawnParticles = (
      x: number,
      y: number,
      z: number,
      colorHex: string,
      count = 10
    ) => {
      let spawned = 0;
      for (const p of particles) {
        if (!p.active && spawned < count) {
          p.active = true;
          p.life = 0;
          p.maxLife = 0.35 + Math.random() * 0.25;
          p.mesh.visible = true;
          p.mesh.position.set(
            x + (Math.random() - 0.5) * 0.45,
            y + (Math.random() - 0.5) * 0.45,
            z + (Math.random() - 0.5) * 0.45
          );
          p.mesh.scale.setScalar(0.8 + Math.random() * 0.6);
          (p.mesh.material as THREE.MeshLambertMaterial).color.set(colorHex);
          p.vx = (Math.random() - 0.5) * 4.5;
          p.vy = 2.0 + Math.random() * 3.5;
          p.vz = (Math.random() - 0.5) * 4.5;
          spawned++;
        }
      }
    };
    spawnParticlesRef.current = spawnParticles;

    // Pre-compile shaders on hardware WebGL
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Re-attach existing online peer avatars if room already had peers
    if (onlineRoom) {
      onlineRoom.players.forEach((p, idx) => {
        if (p.id === clientId) return;
        const avatar = buildRemotePlayerAvatar(p.name, idx);
        avatar.targetPos.set(
          worldData.spawn.x + idx * 1.2,
          worldData.spawn.y,
          worldData.spawn.z + 1.5
        );
        avatar.group.position.copy(avatar.targetPos);
        scene.add(avatar.group);
        peerAvatarsRef.current.set(p.id, avatar);
      });
    }

    // Reusable look direction vector
    const _lookDir = new THREE.Vector3();
    const _quat = new THREE.Quaternion();
    const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

    const getLookVector = () => {
      const st = playerStateRef.current;
      _euler.set(st.pitch, st.yaw, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      return _lookDir.set(0, 0, -1).applyQuaternion(_quat);
    };

    const performMine = () => {
      const blocks = worldRef.current;
      if (!blocks || inventoryOpenRef.current) return;
      const st = playerStateRef.current;
      st.swingTime = 0.22;
      const dir = getLookVector();
      const hit = raycastVoxel(blocks, st.x, st.y + 1.52, st.z, dir.x, dir.y, dir.z, 6.2);
      if (!hit) return;
      const def = BLOCK_DEFS[hit.blockId];
      if (!def?.breakable) return;

      if (hit.blockId === BlockId.TNT) {
        const blastEdits = computeTntExplosionEdits(blocks, hit.hitX, hit.hitY, hit.hitZ);
        for (const e of blastEdits) {
          applyWorldEdit(blocks, e);
        }
        rebuildWorld();
        spawnParticles(hit.hitX + 0.5, hit.hitY + 0.5, hit.hitZ + 0.5, '#FF5A4E', 24);
        audioRef.current?.playExplosion(soundRef.current);
        setMinedCount((c) => c + blastEdits.length);
        if (isOnline && onSendEdit) {
          onSendEdit(hit.hitX, hit.hitY, hit.hitZ, BlockId.Air);
        }
        return;
      }

      applyWorldEdit(blocks, {
        x: hit.hitX,
        y: hit.hitY,
        z: hit.hitZ,
        blockId: BlockId.Air,
      });
      rebuildWorld();
      spawnParticles(hit.hitX + 0.5, hit.hitY + 0.5, hit.hitZ + 0.5, def.accentHex, 10);
      audioRef.current?.playMine(soundRef.current);
      setMinedCount((c) => c + 1);
      if (isOnline && onSendEdit) {
        onSendEdit(hit.hitX, hit.hitY, hit.hitZ, BlockId.Air);
      }
    };

    const performPlace = () => {
      const blocks = worldRef.current;
      if (!blocks || inventoryOpenRef.current) return;
      const st = playerStateRef.current;
      const blockToPlace = selectedBlockRef.current;
      if (blockToPlace === BlockId.Air) return;

      st.swingTime = 0.18;
      const dir = getLookVector();
      const hit = raycastVoxel(blocks, st.x, st.y + 1.52, st.z, dir.x, dir.y, dir.z, 6.2);
      if (!hit) return;

      const px = hit.prevX;
      const py = hit.prevY;
      const pz = hit.prevZ;
      if (!isInsideWorld(px, py, pz) || py === 0) return;

      // Prevent placing block inside player's own AABB
      const halfW = 0.28;
      const overlapsPlayer =
        px + 1 > st.x - halfW &&
        px < st.x + halfW &&
        pz + 1 > st.z - halfW &&
        pz < st.z + halfW &&
        py + 1 > st.y + 0.05 &&
        py < st.y + 1.75;
      if (overlapsPlayer) return;

      applyWorldEdit(blocks, { x: px, y: py, z: pz, blockId: blockToPlace });
      rebuildWorld();
      audioRef.current?.playPlace(soundRef.current);
      setPlacedCount((c) => c + 1);
      if (isOnline && onSendEdit) {
        onSendEdit(px, py, pz, blockToPlace);
      }
    };

    mineActionRef.current = performMine;
    placeActionRef.current = performPlace;

    // AABB collision helper
    const collidesAt = (nx: number, ny: number, nz: number): boolean => {
      const blocks = worldRef.current;
      if (!blocks) return false;
      const r = 0.28;
      const x0 = Math.floor(nx - r);
      const x1 = Math.floor(nx + r);
      const y0 = Math.floor(ny + 0.02);
      const y1 = Math.floor(ny + 1.72);
      const z0 = Math.floor(nz - r);
      const z1 = Math.floor(nz + r);

      for (let bx = x0; bx <= x1; bx++) {
        for (let by = y0; by <= y1; by++) {
          for (let bz = z0; bz <= z1; bz++) {
            if (isBlockSolidAt(blocks, bx, by, bz)) {
              return true;
            }
          }
        }
      }
      return false;
    };

    // Look drag / mouse input handlers on canvas
    let lookPointerId: number | null = null;
    let lookStartX = 0;
    let lookStartY = 0;
    let lookLastX = 0;
    let lookLastY = 0;
    let lookDragged = false;

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (inventoryOpenRef.current) return;
      if (e.button === 2) {
        e.preventDefault();
        performPlace();
        return;
      }
      lookPointerId = e.pointerId;
      lookStartX = e.clientX;
      lookStartY = e.clientY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      lookDragged = false;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onCanvasPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === canvas) return;
      if (lookPointerId !== e.pointerId) return;
      const dx = e.clientX - lookLastX;
      const dy = e.clientY - lookLastY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 5) {
        lookDragged = true;
      }
      const st = playerStateRef.current;
      st.yaw -= dx * 0.0052;
      st.pitch = Math.max(-1.48, Math.min(1.48, st.pitch - dy * 0.0052));
    };

    const onCanvasPointerUp = (e: PointerEvent) => {
      if (lookPointerId !== e.pointerId) return;
      lookPointerId = null;
      if (!lookDragged && e.button === 0 && !inventoryOpenRef.current) {
        if (e.pointerType === 'mouse' && document.pointerLockElement !== canvas) {
          // Try engaging pointer lock on desktop click, and also trigger mine
          if (typeof canvas.requestPointerLock === 'function') {
            try {
              const maybePromise = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
              if (maybePromise && typeof maybePromise.catch === 'function') {
                maybePromise.catch(() => {});
              }
            } catch {
              // ignore pointer lock denial in sandboxed iframes
            }
          }
        }
        performMine();
      }
    };

    const onMouseMoveLocked = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas || inventoryOpenRef.current) return;
      const st = playerStateRef.current;
      st.yaw -= e.movementX * 0.0024;
      st.pitch = Math.max(-1.48, Math.min(1.48, st.pitch - e.movementY * 0.0024));
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === canvas);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    canvas.addEventListener('pointermove', onCanvasPointerMove);
    canvas.addEventListener('pointerup', onCanvasPointerUp);
    canvas.addEventListener('pointercancel', onCanvasPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mousemove', onMouseMoveLocked);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    // WebGL context loss guard
    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(240, mount.clientWidth);
      const h = Math.max(240, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    // Main loop paced with afterDraw guard
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;
    let lastTime = performance.now();
    let lastPosSendAt = 0;
    let lastTargeted: BlockId | null = null;

    const afterDraw = (fn: () => void) => {
      if (disposed) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(fn, 16);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      if (!contextLost) {
        const st = playerStateRef.current;
        const blocks = worldRef.current;
        const keys = keysRef.current;

        // Input movement
        let moveForward = 0;
        let moveStrafe = 0;
        if (!inventoryOpenRef.current) {
          if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) moveStrafe += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) moveStrafe -= 1;
          moveForward -= joyMoveRef.current.y;
          moveStrafe += joyMoveRef.current.x;
        }

        const mag = Math.hypot(moveForward, moveStrafe);
        if (mag > 1) {
          moveForward /= mag;
          moveStrafe /= mag;
        }

        const sinY = Math.sin(st.yaw);
        const cosY = Math.cos(st.yaw);
        const speed = flyingRef.current ? 9.2 : 5.4;
        const wishX = (-sinY * moveForward + cosY * moveStrafe) * speed;
        const wishZ = (-cosY * moveForward - sinY * moveStrafe) * speed;

        st.vx += (wishX - st.vx) * Math.min(1, dt * 14);
        st.vz += (wishZ - st.vz) * Math.min(1, dt * 14);

        const inWater = blocks
          ? getBlock(blocks, Math.floor(st.x), Math.floor(st.y + 0.5), Math.floor(st.z)) ===
            BlockId.Water
          : false;

        if (flyingRef.current) {
          let vert = 0;
          if (!inventoryOpenRef.current) {
            if (keys.has('Space')) vert += 1;
            if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC')) vert -= 1;
          }
          st.vy += (vert * 6.5 - st.vy) * Math.min(1, dt * 12);
          st.onGround = false;
        } else {
          const grav = inWater ? 6.5 : 22.0;
          st.vy -= grav * dt;
          if (inWater) {
            st.vy = Math.max(-2.8, Math.min(4.8, st.vy));
            if (keys.has('Space') && !inventoryOpenRef.current) {
              st.vy = 3.8;
            }
          } else if (keys.has('Space') && st.onGround && !inventoryOpenRef.current) {
            st.vy = 7.8;
            st.onGround = false;
          }
        }

        // Move X with bounds
        const nx = Math.max(MC_MIN_X + 0.4, Math.min(MC_MAX_X + 0.6, st.x + st.vx * dt));
        if (!collidesAt(nx, st.y, st.z)) {
          st.x = nx;
        } else if (st.onGround && !collidesAt(nx, st.y + 1.05, st.z)) {
          // Gentle auto-step up 1 block for smooth mobile ergonomics!
          st.x = nx;
          st.y = Math.floor(st.y) + 1.02;
        } else {
          st.vx = 0;
        }

        // Move Z with bounds
        const nz = Math.max(MC_MIN_Z + 0.4, Math.min(MC_MAX_Z + 0.6, st.z + st.vz * dt));
        if (!collidesAt(st.x, st.y, nz)) {
          st.z = nz;
        } else if (st.onGround && !collidesAt(st.x, st.y + 1.05, nz)) {
          st.z = nz;
          st.y = Math.floor(st.y) + 1.02;
        } else {
          st.vz = 0;
        }

        // Move Y
        const ny = Math.max(1.0, Math.min(MC_WORLD_SIZE_Y + 8, st.y + st.vy * dt));
        if (!collidesAt(st.x, ny, st.z)) {
          st.y = ny;
          st.onGround = false;
        } else {
          if (st.vy < 0) st.onGround = true;
          st.vy = 0;
        }

        // Camera placement & held block animation
        const walkBob =
          (st.onGround || inWater) && Math.hypot(st.vx, st.vz) > 0.6
            ? Math.sin(now * 0.011) * 0.035
            : 0;
        camera.position.set(st.x, st.y + 1.54 + walkBob, st.z);
        camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ');

        const selDef = BLOCK_DEFS[selectedBlockRef.current];
        heldMat.color.set(selDef?.accentHex ?? '#59B444');
        if (st.swingTime > 0) {
          st.swingTime = Math.max(0, st.swingTime - dt);
          const swing = Math.sin((1 - st.swingTime / 0.22) * Math.PI);
          heldMesh.position.set(0.36 - swing * 0.14, -0.32 - swing * 0.08, -0.52 - swing * 0.12);
          heldMesh.rotation.set(0.22 - swing * 0.8, -0.55, 0.1 + swing * 0.3);
        } else {
          heldMesh.position.set(0.36, -0.32 + walkBob * 0.5, -0.52);
          heldMesh.rotation.set(0.22, -0.55, 0.1);
        }

        // Raycast aimed block outline
        if (blocks) {
          const dir = getLookVector();
          const hit = raycastVoxel(blocks, st.x, st.y + 1.54, st.z, dir.x, dir.y, dir.z, 6.2);
          if (hit) {
            targetBox.visible = true;
            targetBox.position.set(hit.hitX + 0.5, hit.hitY + 0.5, hit.hitZ + 0.5);
            if (lastTargeted !== hit.blockId) {
              lastTargeted = hit.blockId;
              setTargetedBlock(hit.blockId);
            }
          } else {
            targetBox.visible = false;
            if (lastTargeted !== null) {
              lastTargeted = null;
              setTargetedBlock(null);
            }
          }
        }

        // Update break/explosion particles
        for (const p of particles) {
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            p.mesh.visible = false;
            continue;
          }
          p.vy -= 14 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += 5 * dt;
          p.mesh.rotation.y += 4 * dt;
        }

        // Smoothly interpolate remote multiplayer players
        for (const avatar of peerAvatarsRef.current.values()) {
          const prevX = avatar.group.position.x;
          const prevZ = avatar.group.position.z;
          avatar.group.position.lerp(avatar.targetPos, Math.min(1, dt * 12));
          // Shortest yaw wrap
          let diffYaw = avatar.targetYaw - avatar.group.rotation.y;
          while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
          while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
          avatar.group.rotation.y += diffYaw * Math.min(1, dt * 12);

          const speedPeer = Math.hypot(
            avatar.group.position.x - prevX,
            avatar.group.position.z - prevZ
          );
          if (speedPeer > 0.004) {
            avatar.walkPhase += dt * 12;
            const swing = Math.sin(avatar.walkPhase) * 0.55;
            avatar.leftLeg.rotation.x = swing;
            avatar.rightLeg.rotation.x = -swing;
            avatar.leftArm.rotation.x = -swing * 0.8;
            avatar.rightArm.rotation.x = swing * 0.8;
          } else {
            avatar.leftLeg.rotation.x *= 0.85;
            avatar.rightLeg.rotation.x *= 0.85;
            avatar.leftArm.rotation.x *= 0.85;
            avatar.rightArm.rotation.x *= 0.85;
          }
        }

        // Broadcast player coordinates in multiplayer (~14 Hz)
        if (isOnline && onSendPos && now - lastPosSendAt > 72) {
          lastPosSendAt = now;
          onSendPos(st.x, st.y, st.z, st.yaw, st.pitch);
        }

        renderer.render(scene, camera);
      }

      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerup', onCanvasPointerUp);
      canvas.removeEventListener('pointercancel', onCanvasPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('mousemove', onMouseMoveLocked);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (document.pointerLockElement === canvas) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      }
      opaqueMesh.geometry.dispose();
      translucentMesh.geometry.dispose();
      opaqueMat.dispose();
      translucentMat.dispose();
      atlasTexture.dispose();
      heldGeo.dispose();
      heldMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      partGeo.dispose();
      for (const p of particles) {
        (p.mesh.material as THREE.Material).dispose();
      }
      peerAvatarsRef.current.clear();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [effectiveSeed, isOnline]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') {
        e.preventDefault();
        setInventoryOpen((v) => !v);
        if (document.pointerLockElement) {
          try {
            document.exitPointerLock();
          } catch {
            // ignore
          }
        }
        return;
      }
      if (e.code === 'Escape' && inventoryOpenRef.current) {
        setInventoryOpen(false);
        return;
      }
      if (inventoryOpenRef.current) return;

      keysRef.current.add(e.code);

      if (e.code.startsWith('Digit')) {
        const num = Number.parseInt(e.code.slice(5), 10);
        if (num >= 1 && num <= 9) {
          setSelectedSlot(num - 1);
        }
      } else if (e.code === 'KeyF') {
        setFlying((f) => !f);
      } else if (e.code === 'KeyQ' || e.code === 'KeyP') {
        placeActionRef.current?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onWheel = (e: WheelEvent) => {
      if (inventoryOpenRef.current) return;
      setSelectedSlot((prev) => (e.deltaY > 0 ? (prev + 1) % 9 : (prev + 8) % 9));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      keysRef.current.clear();
    };
  }, []);

  // Virtual joystick touch handlers
  const joyDragRef = useRef<{ pointerId: number; cx: number; cy: number } | null>(null);
  const handleJoyDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyDragRef.current = {
      pointerId: e.pointerId,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handleJoyMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const j = joyDragRef.current;
    if (!j || j.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const maxR = 36;
    let dx = e.clientX - j.cx;
    let dy = e.clientY - j.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyMoveRef.current = { x: dx / maxR, y: dy / maxR };
    setJoystickUi({ dx, dy });
  }, []);

  const handleJoyUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (joyDragRef.current?.pointerId === e.pointerId) {
      joyDragRef.current = null;
      joyMoveRef.current = { x: 0, y: 0 };
      setJoystickUi({ dx: 0, dy: 0 });
    }
  }, []);

  const filteredInventory = useMemo(() => {
    if (invCategory === 'all') return INVENTORY_BLOCKS;
    return INVENTORY_BLOCKS.filter((id) => BLOCK_DEFS[id].category === invCategory);
  }, [invCategory]);

  const handlePickBlockFromInventory = useCallback(
    (blockId: BlockId) => {
      const existingSlot = hotbar.indexOf(blockId);
      if (existingSlot >= 0) {
        setSelectedSlot(existingSlot);
      } else {
        setHotbar((prev) => {
          const next = [...prev];
          next[selectedSlot] = blockId;
          return next;
        });
      }
      setInventoryOpen(false);
    },
    [hotbar, selectedSlot]
  );

  const cycleSky = useCallback(() => {
    setSkyMode((m) => (m === 'day' ? 'sunset' : m === 'sunset' ? 'night' : 'day'));
  }, []);

  const handleResetWorld = useCallback(() => {
    if (isOnline) {
      onRestartRoom?.();
    } else {
      setLocalSeed(Math.floor(Math.random() * 900_000) + 10_000);
    }
  }, [isOnline, onRestartRoom]);

  const selectedBlockId = hotbar[selectedSlot] ?? BlockId.Grass;
  const targetedDef = targetedBlock ? BLOCK_DEFS[targetedBlock] : null;
  const totalMined = isOnline
    ? onlineRoom?.players.reduce((sum, p) => sum + p.score, 0) ?? minedCount
    : minedCount;

  return (
    <div className="relative z-20 w-full h-[100dvh] overflow-hidden bg-[#131C33] select-none">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* Center Crosshair (pointer-events-none) */}
      {!inventoryOpen && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
        >
          <div className="relative w-6 h-6 flex items-center justify-center">
            <div className="w-5 h-[2.5px] bg-white rounded-full shadow-[0_0_2px_#131C33]" />
            <div className="absolute h-5 w-[2.5px] bg-white rounded-full shadow-[0_0_2px_#131C33]" />
          </div>
        </div>
      )}

      {/* Top HUD Bar (Solid Pop-Art surface, zero backdrop-blur over WebGL) */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 px-3 pt-[max(1rem,calc(env(safe-area-inset-top)+0.4rem))] flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backToMenu}
            className="min-w-[42px] min-h-[42px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="px-3 py-1.5 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center gap-2.5 min-w-0">
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold text-[#131C33] leading-tight truncate">
                {t.mcTitle}
              </div>
              <div className="text-[11px] font-bold text-slate-700 tabular-nums flex items-center gap-1.5">
                {isOnline && (
                  <>
                    <Users className="w-3 h-3 text-[#2563EB]" />
                    <span>{onlineRoom?.players.length ?? 1}</span>
                    <span>·</span>
                  </>
                )}
                <span>
                  {t.mcBlocksMined}: {totalMined}
                </span>
                {!isOnline && (
                  <>
                    <span>·</span>
                    <span>
                      {t.mcBlocksPlaced}: {placedCount}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Center aimed-block readout on desktop / wider screens */}
        {targetedDef && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#131C33] border-2 border-[#FFFDF5] text-white text-xs font-extrabold shadow-[0_3px_0_#0B1120]">
            <img
              src={getBlockSpriteUrl(targetedDef.id)}
              alt=""
              className="w-5 h-5 rounded-sm"
              style={{ imageRendering: 'pixelated' }}
            />
            <span>{targetedDef.label}</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setFlying((f) => !f)}
            aria-label={t.mcFlyBtn}
            title={t.mcFlyBtn}
            className={`min-w-[40px] min-h-[40px] px-2.5 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center gap-1 text-xs font-extrabold cursor-pointer ${
              flying ? 'bg-[#06D6FA] text-[#131C33]' : 'bg-[#FFFDF5] text-[#131C33]'
            }`}
          >
            <Feather className="w-4 h-4" />
            <span className="hidden sm:inline">{t.mcFlyBtn}</span>
          </button>

          <button
            type="button"
            onClick={cycleSky}
            aria-label={t.mcDayNightBtn}
            title={t.mcDayNightBtn}
            className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] cursor-pointer"
          >
            {skyMode === 'night' ? (
              <Moon className="w-4 h-4 text-[#2563EB]" />
            ) : (
              <Sun className="w-4 h-4 text-[#D97706]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? t.soundToggleMute : t.soundToggleUnmute}
            className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {(!isOnline || currentPlayer?.isHost) && (
            <button
              type="button"
              onClick={handleResetWorld}
              aria-label={t.restart}
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          {isOnline && onLeaveRoom && (
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label={t.leaveRoom}
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#FF5A4E] hover:bg-[#FF7369] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-white cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Bottom Controls: Virtual Joystick (left), Mine/Place/Jump (right), 9-Slot Hotbar + Bag (center bottom) */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 px-3 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] flex flex-col gap-2.5">
        <div className="flex items-end justify-between gap-2">
          {/* Touch Movement Pad */}
          <div
            data-no-bg-drag="true"
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="pointer-events-auto relative w-24 h-24 sm:w-26 sm:h-26 rounded-full bg-[#131C33]/85 border-[3px] border-[#FFFDF5] shadow-[0_4px_0_#0B1120] touch-none flex items-center justify-center"
          >
            <div className="w-3 h-3 rounded-full bg-white/25" />
            <div
              className="absolute w-10 h-10 rounded-full bg-[#FFD22E] border-2 border-[#131C33] shadow-[0_2px_0_#131C33]"
              style={{
                transform: `translate3d(${joystickUi.dx}px, ${joystickUi.dy}px, 0)`,
              }}
            />
          </div>

          {/* Desktop subtle controls reminder (when not locked) */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-lg bg-[#131C33]/85 border border-[#FFFDF5]/60 text-[11px] font-bold text-[#FFFDF5]">
            <span>{pointerLocked ? t.mcControlsHint : t.mcControlsHint}</span>
          </div>

          {/* Right Action Cluster: Mine, Place, Jump */}
          <div className="pointer-events-auto grid grid-cols-2 gap-2 items-end">
            <button
              type="button"
              onClick={() => mineActionRef.current?.()}
              className="min-w-[56px] min-h-[52px] px-3 rounded-2xl bg-[#FF5A4E] hover:bg-[#FF7369] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none flex flex-col items-center justify-center text-white cursor-pointer"
            >
              <Pickaxe className="w-5 h-5" />
              <span className="text-[10px] font-extrabold mt-0.5">{t.mcMineBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => placeActionRef.current?.()}
              className="min-w-[56px] min-h-[52px] px-3 rounded-2xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none flex flex-col items-center justify-center text-[#131C33] cursor-pointer"
            >
              <Hammer className="w-5 h-5" />
              <span className="text-[10px] font-extrabold mt-0.5">{t.mcPlaceBtn}</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                keysRef.current.add('Space');
              }}
              onPointerUp={() => keysRef.current.delete('Space')}
              onPointerLeave={() => keysRef.current.delete('Space')}
              onPointerCancel={() => keysRef.current.delete('Space')}
              className="col-span-2 min-h-[44px] px-4 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none font-display text-xs font-extrabold text-[#131C33] cursor-pointer"
            >
              {t.mcJumpBtn}
            </button>
          </div>
        </div>

        {/* Classic Minecraft 9-Slot Hotbar + Backpack Inventory Button */}
        <div className="pointer-events-auto mx-auto flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#131C33] border-[3px] border-[#FFFDF5] shadow-[0_4px_0_#0B1120] max-w-full overflow-x-auto">
          {hotbar.map((blockId, idx) => {
            const active = idx === selectedSlot;
            const def = BLOCK_DEFS[blockId];
            return (
              <button
                key={`${idx}-${blockId}`}
                type="button"
                onClick={() => setSelectedSlot(idx)}
                title={def.label}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl border-2 flex items-center justify-center transition-transform cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#FFD22E] border-[#FFFDF5] scale-105 -translate-y-0.5'
                    : 'bg-[#1B2747] border-[#33467A] hover:border-white/70'
                }`}
              >
                <img
                  src={getBlockSpriteUrl(blockId)}
                  alt={def.label}
                  className="w-7 h-7 rounded-[3px] border border-[#131C33]"
                  style={{ imageRendering: 'pixelated' }}
                />
                <span className="absolute bottom-0.5 right-1 text-[9px] font-black text-white drop-shadow-[0_1px_0_#131C33]">
                  {idx + 1}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setInventoryOpen(true)}
            aria-label={t.mcInventory}
            title={`${t.mcInventory} (E)`}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#06D6FA] hover:bg-[#3CE4FF] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] cursor-pointer shrink-0"
          >
            <Backpack className="w-5 h-5" />
          </button>
        </div>

        <div className="text-center text-[11px] font-bold text-white drop-shadow-[0_1px_0_#131C33]">
          {BLOCK_DEFS[selectedBlockId]?.label}
        </div>
      </div>

      {/* Full Block Inventory Modal */}
      {inventoryOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1120]/80 flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-[480px] max-h-[86dvh] bg-[#FFFDF5] border-[3px] border-[#131C33] rounded-3xl shadow-[0_6px_0_#131C33] p-4 sm:p-5 flex flex-col gap-3.5 text-[#131C33]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#34D366] border-2 border-[#131C33] flex items-center justify-center">
                  <Layers className="w-5 h-5 text-[#131C33]" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold leading-tight">
                    {t.mcInventory}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {t.mcTapHotbarHint}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInventoryOpen(false)}
                aria-label={t.closeLabel}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'all', label: t.mcCatAll },
                  { id: 'nature', label: t.mcCatNature },
                  { id: 'building', label: t.mcCatBuilding },
                  { id: 'ores', label: t.mcCatOres },
                  { id: 'decor', label: t.mcCatDecor },
                ] as { id: BlockCategory; label: string }[]
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setInvCategory(cat.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                    invCategory === cat.id
                      ? 'bg-[#FFD22E] text-[#131C33] border-[#131C33]'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:border-[#131C33]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Editable Hotbar Target Selector */}
            <div className="p-2 rounded-2xl bg-[#131C33] border-2 border-[#131C33] flex items-center gap-1.5 overflow-x-auto">
              {hotbar.map((bid, idx) => (
                <button
                  key={`inv-slot-${idx}`}
                  type="button"
                  onClick={() => setSelectedSlot(idx)}
                  className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                    idx === selectedSlot
                      ? 'bg-[#FFD22E] border-white'
                      : 'bg-[#1B2747] border-[#33467A]'
                  }`}
                >
                  <img
                    src={getBlockSpriteUrl(bid)}
                    alt=""
                    className="w-6 h-6"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </button>
              ))}
            </div>

            {/* Block Palette Grid */}
            <div className="flex-1 overflow-y-auto grid grid-cols-4 sm:grid-cols-5 gap-2 pr-0.5">
              {filteredInventory.map((blockId) => {
                const def = BLOCK_DEFS[blockId];
                const isSelected = hotbar[selectedSlot] === blockId;
                return (
                  <button
                    key={blockId}
                    type="button"
                    onClick={() => handlePickBlockFromInventory(blockId)}
                    className={`p-2 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#8CEFA9] border-[#131C33] shadow-[0_2px_0_#131C33]'
                        : 'bg-white border-slate-300 hover:border-[#131C33]'
                    }`}
                  >
                    <img
                      src={getBlockSpriteUrl(blockId)}
                      alt={def.label}
                      className="w-9 h-9 rounded-[4px] border border-[#131C33]"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <span className="text-[10px] font-extrabold text-[#131C33] leading-tight line-clamp-2">
                      {def.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

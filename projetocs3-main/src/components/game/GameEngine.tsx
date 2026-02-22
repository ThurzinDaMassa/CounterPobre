import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { generatePlayerId, getUsername, updatePlayerPosition, updatePlayerHealth, updatePlayerAmmo, recordGameEvent, respawnPlayer, removePlayerFromRoom } from '@/lib/gameUtils';
import { supabase } from '@/integrations/supabase/client';
import { MAP_STRUCTURES, MAP_AABBS, MATERIAL_COLORS, MATERIAL_EDGE_COLORS, checkCollision, getRandomSpawn, MAP_BOUNDS } from '@/lib/mapData';
import { WEAPONS, WEAPON_SLOTS, getWeaponBySlot, type WeaponDef } from '@/lib/weaponData';
import GameHUD from './GameHUD';
import DeathScreen from './DeathScreen';
import KillFeed from './KillFeed';

interface GameEngineProps {
  roomId: string;
  roomCode: string;
  team: 'ct' | 't';
  gameMode: 'deathmatch' | 'competitive';
  onLeave: () => void;
}

interface PlayerData {
  player_id: string;
  username: string;
  team: 'ct' | 't';
  health: number;
  ammo: number;
  reserve_ammo: number;
  is_alive: boolean;
  kills: number;
  deaths: number;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  rot_y: number;
}

interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  isHeadshot: boolean;
  timestamp: number;
}

// ====== WEAPON VIEWMODEL BUILDERS ======
function buildRifleModel(): THREE.Group {
  const g = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const wood = new THREE.MeshLambertMaterial({ color: 0x4a3520 });
  const metal = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
  // Barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.5, 8), dark);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0, -0.35);
  // Upper receiver
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.32), dark);
  upper.position.set(0, 0.01, -0.08);
  // Lower receiver
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.18), metal);
  lower.position.set(0, -0.03, 0.02);
  // Magazine
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.06), dark);
  mag.position.set(0, -0.1, 0.04); mag.rotation.x = 0.15;
  // Stock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.18), wood);
  stock.position.set(0, 0, 0.2);
  // Handguard
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.16), wood);
  handguard.position.set(0, -0.01, -0.18);
  // Front sight
  const fSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.008), dark);
  fSight.position.set(0, 0.05, -0.45);
  // Rear sight
  const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.008), dark);
  rSight.position.set(0, 0.04, 0.05);
  // Muzzle marker (invisible, used for flash position)
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.005, 4, 4), new THREE.MeshBasicMaterial({ visible: false }));
  muzzle.position.set(0, 0, -0.6);
  muzzle.name = 'muzzle';
  g.add(barrel, upper, lower, mag, stock, handguard, fSight, rSight, muzzle);
  return g;
}

function buildPistolModel(): THREE.Group {
  const g = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const grip = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
  // Slide
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.2), dark);
  slide.position.set(0, 0.01, -0.05);
  // Frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.14), grip);
  frame.position.set(0, -0.015, 0);
  // Grip
  const gripMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.04), grip);
  gripMesh.position.set(0, -0.06, 0.04); gripMesh.rotation.x = 0.2;
  // Barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), dark);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.01, -0.18);
  // Trigger guard
  const tg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 0.04), dark);
  tg.position.set(0, -0.035, 0.01);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.003, 4, 4), new THREE.MeshBasicMaterial({ visible: false }));
  muzzle.position.set(0, 0.01, -0.22);
  muzzle.name = 'muzzle';
  g.add(slide, frame, gripMesh, barrel, tg, muzzle);
  return g;
}

function buildKnifeModel(): THREE.Group {
  const g = new THREE.Group();
  const blade = new THREE.MeshLambertMaterial({ color: 0x888888 });
  const handle = new THREE.MeshLambertMaterial({ color: 0x2a1a0a });
  // Blade
  const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.025, 0.2), blade);
  bladeMesh.position.set(0, 0, -0.15);
  // Blade tip (tapered)
  const tipGeo = new THREE.ConeGeometry(0.013, 0.06, 4);
  tipGeo.rotateX(-Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, blade);
  tip.position.set(0, 0, -0.28);
  // Handle
  const handleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.1), handle);
  handleMesh.position.set(0, 0, 0);
  // Guard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.015), blade);
  guard.position.set(0, 0, -0.05);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.003, 4, 4), new THREE.MeshBasicMaterial({ visible: false }));
  muzzle.position.set(0, 0, -0.3);
  muzzle.name = 'muzzle';
  g.add(bladeMesh, tip, handleMesh, guard, muzzle);
  return g;
}

const WEAPON_BUILDERS = [buildRifleModel, buildPistolModel, buildKnifeModel];

// ====== PLAYER MODEL BUILDER ======
function createPlayerMesh(playerTeam: 'ct' | 't'): THREE.Group {
  const group = new THREE.Group();
  const skinColor = 0xd4a574;
  const teamColor = playerTeam === 'ct' ? 0x2255cc : 0xcc5522;
  const pantsColor = playerTeam === 'ct' ? 0x1a2244 : 0x3a2a1a;
  const bootColor = 0x222222;
  const skinMat = new THREE.MeshLambertMaterial({ color: skinColor });
  const teamMat = new THREE.MeshLambertMaterial({ color: teamColor });
  const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
  const bootMat = new THREE.MeshLambertMaterial({ color: bootColor });
  const gunMat = new THREE.MeshLambertMaterial({ color: 0x333333 });

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), skinMat);
  head.position.y = 1.65; head.name = 'head';
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), teamMat);
  helmet.position.y = 1.68;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 6), skinMat);
  neck.position.y = 1.45;
  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.25), teamMat);
  torso.position.y = 1.12;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.06, 0.27), bootMat);
  belt.position.y = 0.82;
  // Arms
  const lArmUp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.3, 6), teamMat);
  lArmUp.position.set(-0.3, 1.2, 0); lArmUp.rotation.z = 0.15; lArmUp.name = 'lArmUp';
  const lArmLow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.28, 6), skinMat);
  lArmLow.position.set(-0.32, 0.92, -0.05); lArmLow.name = 'lArmLow';
  const rArmUp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.3, 6), teamMat);
  rArmUp.position.set(0.3, 1.2, 0); rArmUp.rotation.z = -0.15; rArmUp.rotation.x = -0.5;
  const rArmLow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.28, 6), skinMat);
  rArmLow.position.set(0.32, 0.98, -0.15); rArmLow.rotation.x = -0.8;
  // Legs
  const lLegUp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.4, 6), pantsMat);
  lLegUp.position.set(-0.12, 0.58, 0); lLegUp.name = 'lLegUp';
  const lLegLow = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.38, 6), pantsMat);
  lLegLow.position.set(-0.12, 0.2, 0); lLegLow.name = 'lLegLow';
  const rLegUp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.4, 6), pantsMat);
  rLegUp.position.set(0.12, 0.58, 0); rLegUp.name = 'rLegUp';
  const rLegLow = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.38, 6), pantsMat);
  rLegLow.position.set(0.12, 0.2, 0); rLegLow.name = 'rLegLow';
  // Boots
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.16), bootMat);
  lBoot.position.set(-0.12, 0.04, 0.02);
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.16), bootMat);
  rBoot.position.set(0.12, 0.04, 0.02);
  // Gun in hand
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.45), gunMat);
  gunBody.position.set(0.34, 1.05, -0.35); gunBody.rotation.x = -0.3;

  group.add(head, helmet, neck, torso, belt, lArmUp, lArmLow, rArmUp, rArmLow,
    lLegUp, lLegLow, rLegUp, rLegLow, lBoot, rBoot, gunBody);
  return group;
}

// ====== WALKING ANIMATION FOR OTHER PLAYERS ======
function animatePlayerWalk(group: THREE.Group, time: number, isMoving: boolean) {
  const lLegUp = group.getObjectByName('lLegUp');
  const rLegUp = group.getObjectByName('rLegUp');
  const lLegLow = group.getObjectByName('lLegLow');
  const rLegLow = group.getObjectByName('rLegLow');
  const lArmUp = group.getObjectByName('lArmUp');
  const lArmLow = group.getObjectByName('lArmLow');
  if (!lLegUp || !rLegUp) return;
  const swing = isMoving ? Math.sin(time * 8) * 0.4 : 0;
  lLegUp.rotation.x = swing;
  rLegUp.rotation.x = -swing;
  if (lLegLow) lLegLow.rotation.x = swing * 0.5;
  if (rLegLow) rLegLow.rotation.x = -swing * 0.5;
  if (lArmUp) lArmUp.rotation.x = -swing * 0.3;
  if (lArmLow) lArmLow.rotation.x = -swing * 0.2;
}

// ====== MAIN GAME ENGINE ======
const GameEngine: React.FC<GameEngineProps> = ({ roomId, roomCode, team, gameMode, onLeave }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const animFrameRef = useRef<number>(0);

  const playerId = generatePlayerId();
  const username = getUsername();

  // Player state ref (mutable for game loop)
  const playerRef = useRef({
    pos: new THREE.Vector3(...Object.values(getRandomSpawn(team))),
    vel: new THREE.Vector3(),
    yaw: 0, pitch: 0,
    isGrounded: true, // Start grounded so movement works immediately
    isCrouching: false,
    health: 100, armor: 50,
    isAlive: true,
    isReloading: false,
    kills: 0, deaths: 0,
    lastShot: 0, muzzleFlash: 0, damageFlash: 0,
    currentWeapon: 0, // index in WEAPON_SLOTS
    weaponAmmo: [30, 12, 1],
    weaponReserve: [300, 60, 0],
    currentSpread: 0,
    spawnProtection: 3000,
    spawnTime: Date.now(),
    mouseDown: false,
    lastPosX: 0, lastPosZ: 0, // for detecting movement
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const playersRef = useRef<PlayerData[]>([]);
  const pointerLockedRef = useRef(false);

  // React state for HUD
  const [health, setHealth] = useState(100);
  const [armor, setArmor] = useState(50);
  const [ammo, setAmmo] = useState(30);
  const [reserveAmmo, setReserveAmmo] = useState(300);
  const [isAlive, setIsAlive] = useState(true);
  const [isReloading, setIsReloading] = useState(false);
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [players, setPlayers] = useState<PlayerData[]>([]);
  const [killedBy, setKilledBy] = useState('');
  const [myKills, setMyKills] = useState(0);
  const [myDeaths, setMyDeaths] = useState(0);
  const [currentWeaponName, setCurrentWeaponName] = useState('AK-47');
  const [currentWeaponSlot, setCurrentWeaponSlot] = useState(1);
  const [hitMarker, setHitMarker] = useState(false);

  const otherPlayerMeshes = useRef<Map<string, THREE.Group>>(new Map());
  const playerTargets = useRef<Map<string, { x: number; y: number; z: number; rotY: number; prevX: number; prevZ: number }>>(new Map());
  // Store previous positions for walk animation detection
  const playerPrevPos = useRef<Map<string, { x: number; z: number }>>(new Map());

  const addKillFeed = useCallback((killer: string, victim: string, isHeadshot: boolean) => {
    const entry: KillFeedEntry = { id: `${Date.now()}_${Math.random()}`, killer, victim, isHeadshot, timestamp: Date.now() };
    setKillFeed(prev => [entry, ...prev].slice(0, 6));
    setTimeout(() => setKillFeed(prev => prev.filter(e => e.id !== entry.id)), 5000);
  }, []);

  // Get current weapon def
  const getWeapon = (): WeaponDef => {
    return WEAPONS[WEAPON_SLOTS[playerRef.current.currentWeapon]];
  };

  // Update HUD ammo display
  const syncAmmoHUD = () => {
    const p = playerRef.current;
    const idx = p.currentWeapon;
    setAmmo(p.weaponAmmo[idx]);
    setReserveAmmo(p.weaponReserve[idx]);
  };

  // Weapon viewmodel refs
  const weaponModelsRef = useRef<THREE.Group[]>([]);
  const gunGroupRef = useRef<THREE.Group | null>(null);
  const muzzleLightRef = useRef<THREE.PointLight | null>(null);

  // Switch weapon
  const switchWeapon = (slot: number) => {
    const p = playerRef.current;
    if (p.isReloading) return;
    const idx = slot - 1;
    if (idx < 0 || idx >= WEAPON_SLOTS.length || idx === p.currentWeapon) return;
    p.currentWeapon = idx;
    p.currentSpread = 0;
    const wep = WEAPONS[WEAPON_SLOTS[idx]];
    setCurrentWeaponName(wep.name);
    setCurrentWeaponSlot(wep.slot);
    syncAmmoHUD();
    // Switch viewmodel
    weaponModelsRef.current.forEach((m, i) => { m.visible = i === idx; });
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // ====== SCENE SETUP ======
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x667788);
    scene.fog = new THREE.FogExp2(0x667788, 0.008);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, mount.clientWidth / mount.clientHeight, 0.05, 150);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // ====== LIGHTING (brighter) ======
    const ambient = new THREE.AmbientLight(0xccddee, 4);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xfff5e0, 4);
    sun.position.set(15, 35, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -35; sun.shadow.camera.right = 35;
    sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x99aacc, 2.5);
    fill.position.set(-15, 25, -10);
    scene.add(fill);
    const hemiLight = new THREE.HemisphereLight(0x99bbdd, 0x557744, 1.5);
    scene.add(hemiLight);

    // Atmospheric point lights
    [[-20, 5, -20, 0x7799ff], [20, 5, 20, 0xffaa55], [0, 6, 0, 0xffffff],
     [-17, 3.5, 0, 0x99aacc], [17, 3.5, 0, 0x99aacc], [0, 3.5, -20, 0xbbccdd], [0, 3.5, 20, 0xbbccdd]
    ].forEach(([x, y, z, c]) => {
      const pl = new THREE.PointLight(c as number, 2.5, 35);
      pl.position.set(x as number, y as number, z as number);
      scene.add(pl);
    });

    // ====== FLOOR ======
    const floorGeo = new THREE.PlaneGeometry(60, 60, 30, 30);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x6a7a60 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Concrete paths
    const pathMat = new THREE.MeshLambertMaterial({ color: 0x7a7a7a });
    [{ w: 4, d: 60, x: 0, z: 0 }, { w: 60, d: 4, x: 0, z: 0 }].forEach(p => {
      const pg = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d), pathMat);
      pg.rotation.x = -Math.PI / 2; pg.position.set(p.x, 0.01, p.z);
      scene.add(pg);
    });

    const gridHelper = new THREE.GridHelper(60, 30, 0x666677, 0x555566);
    gridHelper.position.y = 0.02;
    (gridHelper.material as THREE.Material).opacity = 0.12;
    (gridHelper.material as THREE.Material).transparent = true;
    scene.add(gridHelper);

    // ====== BUILD MAP STRUCTURES ======
    const wallMeshes: THREE.Mesh[] = [];
    MAP_STRUCTURES.forEach(([x, y, z, w, h, d, matType]) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshLambertMaterial({ color: MATERIAL_COLORS[matType] || 0x777777 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      wallMeshes.push(mesh);
      const edges = new THREE.EdgesGeometry(geo);
      const edgeMat = new THREE.LineBasicMaterial({
        color: MATERIAL_EDGE_COLORS[matType] || 0x999999,
        transparent: true, opacity: 0.25
      });
      const edgeMesh = new THREE.LineSegments(edges, edgeMat);
      edgeMesh.position.copy(mesh.position);
      scene.add(edgeMesh);
    });

    // ====== SPAWN ZONE MARKERS ======
    const ctZone = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshLambertMaterial({ color: 0x003366, transparent: true, opacity: 0.12 })
    );
    ctZone.rotation.x = -Math.PI / 2; ctZone.position.set(-22, 0.03, -22);
    scene.add(ctZone);
    const tZone = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshLambertMaterial({ color: 0x663300, transparent: true, opacity: 0.12 })
    );
    tZone.rotation.x = -Math.PI / 2; tZone.position.set(22, 0.03, 22);
    scene.add(tZone);

    // ====== WEAPON VIEWMODELS ======
    const gunGroup = new THREE.Group();
    gunGroupRef.current = gunGroup;
    const rifleModel = buildRifleModel();
    const pistolModel = buildPistolModel();
    const knifeModel = buildKnifeModel();
    pistolModel.visible = false;
    knifeModel.visible = false;
    gunGroup.add(rifleModel, pistolModel, knifeModel);
    weaponModelsRef.current = [rifleModel, pistolModel, knifeModel];
    gunGroup.position.set(0.2, -0.15, -0.3);
    camera.add(gunGroup);
    scene.add(camera);

    // Muzzle flash light
    const muzzleLight = new THREE.PointLight(0xffaa22, 0, 12);
    muzzleLightRef.current = muzzleLight;
    camera.add(muzzleLight);
    muzzleLight.position.set(0.2, -0.05, -0.7);

    // ====== INPUT HANDLERS ======
    const onResize = () => {
      if (!mount || !rendererRef.current || !cameraRef.current) return;
      cameraRef.current.aspect = mount.clientWidth / mount.clientHeight;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const onClick = () => {
      if (mount && !pointerLockedRef.current && playerRef.current.isAlive) {
        mount.requestPointerLock();
      }
    };
    mount.addEventListener('click', onClick);

    const onPointerLockChange = () => {
      pointerLockedRef.current = document.pointerLockElement === mount;
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);

    const onMouseMove = (e: MouseEvent) => {
      if (!pointerLockedRef.current) return;
      const sensitivity = 0.002;
      playerRef.current.yaw -= e.movementX * sensitivity;
      playerRef.current.pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, playerRef.current.pitch - e.movementY * sensitivity));
    };
    document.addEventListener('mousemove', onMouseMove);

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (['Space', 'Tab', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'ShiftLeft', 'ShiftRight',
           'Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Digit1') switchWeapon(1);
      if (e.code === 'Digit2') switchWeapon(2);
      if (e.code === 'Digit3') switchWeapon(3);
    };
    const onKeyUp = (e: KeyboardEvent) => { keysRef.current[e.code] = false; };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // ====== VFX: BULLET TRACER + MUZZLE PARTICLES ======
    const createBulletTracer = (from: THREE.Vector3, to: THREE.Vector3) => {
      const dir = to.clone().sub(from);
      const length = dir.length();
      const midPoint = from.clone().add(to).multiplyScalar(0.5);
      // Core tracer (bright)
      const tracerGeo = new THREE.CylinderGeometry(0.01, 0.01, length, 4);
      tracerGeo.rotateX(Math.PI / 2);
      const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffee44, transparent: true, opacity: 1 });
      const tracer = new THREE.Mesh(tracerGeo, tracerMat);
      tracer.position.copy(midPoint); tracer.lookAt(to);
      scene.add(tracer);
      // Outer glow
      const glowGeo = new THREE.CylinderGeometry(0.04, 0.04, length, 4);
      glowGeo.rotateX(Math.PI / 2);
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xffaa11, transparent: true, opacity: 0.2 });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.copy(midPoint); glow.lookAt(to);
      scene.add(glow);
      // Impact spark cluster
      const sparkCount = 5;
      const sparks: THREE.Mesh[] = [];
      for (let i = 0; i < sparkCount; i++) {
        const s = new THREE.Mesh(
          new THREE.SphereGeometry(0.02 + Math.random() * 0.03, 4, 4),
          new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffffff : 0xffcc33, transparent: true, opacity: 1 })
        );
        s.position.copy(to).add(new THREE.Vector3((Math.random() - 0.5) * 0.15, Math.random() * 0.1, (Math.random() - 0.5) * 0.15));
        scene.add(s);
        sparks.push(s);
      }
      // Smoke puff at impact
      const smoke = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.4 })
      );
      smoke.position.copy(to);
      scene.add(smoke);

      let opacity = 1;
      const fade = () => {
        opacity -= 0.08;
        tracerMat.opacity = Math.max(0, opacity);
        glowMat.opacity = Math.max(0, opacity * 0.2);
        sparks.forEach(s => { (s.material as THREE.MeshBasicMaterial).opacity = Math.max(0, opacity); s.position.y += 0.02; });
        (smoke.material as THREE.MeshBasicMaterial).opacity = Math.max(0, opacity * 0.3);
        smoke.scale.multiplyScalar(1.05);
        if (opacity > 0) requestAnimationFrame(fade);
        else {
          scene.remove(tracer, glow, smoke);
          sparks.forEach(s => scene.remove(s));
          tracerGeo.dispose(); glowGeo.dispose(); tracerMat.dispose(); glowMat.dispose();
          sparks.forEach(s => { s.geometry.dispose(); (s.material as THREE.Material).dispose(); });
          smoke.geometry.dispose(); (smoke.material as THREE.Material).dispose();
        }
      };
      requestAnimationFrame(fade);
    };

    // ====== MUZZLE FLASH PARTICLES ======
    const createMuzzleFlash = () => {
      if (!cameraRef.current) return;
      // Get muzzle world position from current weapon model
      const activeModel = weaponModelsRef.current[playerRef.current.currentWeapon];
      const muzzleObj = activeModel?.getObjectByName('muzzle');
      if (!muzzleObj) return;
      const worldPos = new THREE.Vector3();
      muzzleObj.getWorldPosition(worldPos);
      // Flash sphere
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffdd44, transparent: true, opacity: 1 })
      );
      flash.position.copy(worldPos);
      scene.add(flash);
      // Small particles
      const parts: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.015, 4, 4),
          new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0.8 })
        );
        p.position.copy(worldPos);
        p.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.3, Math.random() * 0.2, -Math.random() * 0.3);
        scene.add(p);
        parts.push(p);
      }
      let life = 1;
      const animate = () => {
        life -= 0.15;
        (flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, life);
        flash.scale.multiplyScalar(1.1);
        parts.forEach(p => {
          p.position.add(p.userData.vel.clone().multiplyScalar(0.05));
          (p.material as THREE.MeshBasicMaterial).opacity = Math.max(0, life * 0.6);
        });
        if (life > 0) requestAnimationFrame(animate);
        else {
          scene.remove(flash); flash.geometry.dispose(); (flash.material as THREE.Material).dispose();
          parts.forEach(p => { scene.remove(p); p.geometry.dispose(); (p.material as THREE.Material).dispose(); });
        }
      };
      requestAnimationFrame(animate);
    };

    // ====== SHOOTING LOGIC ======
    const shoot = async () => {
      const p = playerRef.current;
      if (!p.isAlive || p.isReloading || !pointerLockedRef.current) return;
      const weapon = getWeapon();
      const weapIdx = p.currentWeapon;

      if (weapon.slot !== 3) {
        if (p.weaponAmmo[weapIdx] <= 0) {
          if (p.weaponReserve[weapIdx] > 0) startReload();
          return;
        }
      }

      const now = Date.now();
      if (now - p.lastShot < weapon.fireRate) return;
      p.lastShot = now;

      if (weapon.slot !== 3) {
        p.weaponAmmo[weapIdx]--;
        syncAmmoHUD();
      }

      p.muzzleFlash = now;
      if (muzzleLightRef.current) muzzleLightRef.current.intensity = 5;
      setTimeout(() => { if (muzzleLightRef.current) muzzleLightRef.current.intensity = 0; }, 60);

      // Create muzzle flash particles
      if (weapon.slot !== 3) createMuzzleFlash();

      // Apply recoil
      p.pitch += weapon.recoilY * (0.8 + Math.random() * 0.4);
      p.yaw += (Math.random() - 0.5) * weapon.recoilX * 2;
      p.pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, p.pitch));
      p.currentSpread = Math.min(0.06, p.currentSpread + weapon.spreadIncrease);

      if (!cameraRef.current || !sceneRef.current) return;

      // Raycast with spread
      const ray = new THREE.Raycaster();
      const spreadVec = new THREE.Vector2(
        (Math.random() - 0.5) * p.currentSpread,
        (Math.random() - 0.5) * p.currentSpread
      );
      ray.setFromCamera(spreadVec, cameraRef.current);

      // Wall hits
      const wallHits = ray.intersectObjects(wallMeshes, false);
      let maxDist = weapon.range;
      if (wallHits.length > 0 && wallHits[0].distance < maxDist) maxDist = wallHits[0].distance;
      const tracerEnd = wallHits.length > 0 && wallHits[0].distance < weapon.range
        ? wallHits[0].point.clone()
        : ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(weapon.range));

      // Get tracer start from muzzle
      const activeModel = weaponModelsRef.current[p.currentWeapon];
      const muzzleMarker = activeModel?.getObjectByName('muzzle');
      let tracerStart = ray.ray.origin.clone();
      if (muzzleMarker) {
        const wp = new THREE.Vector3();
        muzzleMarker.getWorldPosition(wp);
        tracerStart = wp;
      }

      // Player hits
      const playerMeshes: THREE.Object3D[] = [];
      otherPlayerMeshes.current.forEach(group => playerMeshes.push(group));
      const playerHits = ray.intersectObjects(playerMeshes, true);

      let hitSomething = false;
      for (const hit of playerHits) {
        if (hit.distance > maxDist) break;
        let hitPlayerId = '';
        otherPlayerMeshes.current.forEach((group, pid) => {
          if (group.getObjectById(hit.object.id) || hit.object.parent?.id === group.id || hit.object.id === group.id) {
            hitPlayerId = pid;
          }
        });
        if (!hitPlayerId) continue;
        const target = playersRef.current.find(tp => tp.player_id === hitPlayerId);
        if (!target || !target.is_alive || target.team === team) break;

        // Headshot detection
        const hitY = hit.point.y;
        const isHeadshot = hitY > target.pos_y + 1.5;
        const dmg = isHeadshot ? weapon.headshotDamage : weapon.damage;

        createBulletTracer(tracerStart, hit.point.clone());
        hitSomething = true;

        setHitMarker(true);
        setTimeout(() => setHitMarker(false), 150);

        const newHP = Math.max(0, (target.health ?? 100) - dmg);
        await updatePlayerHealth(roomId, hitPlayerId, newHP);
        await recordGameEvent(roomId, newHP <= 0 ? 'kill' : 'hit', {
          shooterId: playerId, targetId: hitPlayerId, damage: dmg, isHeadshot,
        });
        if (newHP <= 0) {
          const nk = playerRef.current.kills + 1;
          await supabase.from('room_players').update({ kills: nk }).eq('room_id', roomId).eq('player_id', playerId);
          playerRef.current.kills = nk;
          setMyKills(nk);
          addKillFeed(username, target.username, isHeadshot);
        }
        break;
      }

      if (!hitSomething) {
        createBulletTracer(tracerStart, tracerEnd);
      }

      if (weapon.slot !== 3) {
        await updatePlayerAmmo(roomId, playerId, p.weaponAmmo[weapIdx], p.weaponReserve[weapIdx]);
      }
    };

    // Mouse handlers for auto-fire
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || !pointerLockedRef.current) return;
      playerRef.current.mouseDown = true;
      shoot();
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) playerRef.current.mouseDown = false;
    };
    mount.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    // Reload
    const startReload = () => {
      const p = playerRef.current;
      const weapon = getWeapon();
      if (weapon.slot === 3 || p.isReloading) return;
      const idx = p.currentWeapon;
      if (p.weaponReserve[idx] <= 0 || p.weaponAmmo[idx] >= weapon.magSize) return;
      p.isReloading = true;
      setIsReloading(true);
      setTimeout(() => {
        const needed = weapon.magSize - p.weaponAmmo[idx];
        const take = Math.min(needed, p.weaponReserve[idx]);
        p.weaponAmmo[idx] += take;
        p.weaponReserve[idx] -= take;
        p.isReloading = false;
        setIsReloading(false);
        syncAmmoHUD();
        updatePlayerAmmo(roomId, playerId, p.weaponAmmo[idx], p.weaponReserve[idx]);
      }, weapon.reloadTime);
    };

    // ====== GAME LOOP ======
    let lastTime = performance.now();
    const GRAVITY = -22;
    const SPEED = 8;
    const CROUCH_SPEED = 4;
    const JUMP_VEL = 8;
    const EYE_NORMAL = 1.6;
    const EYE_CROUCH = 0.9;
    let posUpdateTimer = 0;
    let autoFireTimer = 0;

    const loop = (now: number) => {
      animFrameRef.current = requestAnimationFrame(loop);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const p = playerRef.current;

      if (!p.isAlive) { renderer.render(scene, camera); return; }

      // ---- Auto-fire ----
      autoFireTimer += dt * 1000;
      const weapon = getWeapon();
      if (p.mouseDown && weapon.auto && autoFireTimer > weapon.fireRate) {
        autoFireTimer = 0;
        shoot();
      }

      // ---- Spread recovery ----
      p.currentSpread = Math.max(0, p.currentSpread - weapon.spreadRecovery * dt);

      // ---- Crouch (SHIFT) ----
      const crouching = keysRef.current['ShiftLeft'] || keysRef.current['ShiftRight'];
      p.isCrouching = crouching;
      const targetEye = crouching ? EYE_CROUCH : EYE_NORMAL;
      camera.position.y += (targetEye - camera.position.y) * dt * 10;

      // ---- Reload key ----
      if (keysRef.current['KeyR'] && !p.isReloading) startReload();

      // ---- Movement (WASD) ----
      const speed = crouching ? CROUCH_SPEED : SPEED;
      const forward = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
      const moveDir = new THREE.Vector3();
      if (keysRef.current['KeyW']) moveDir.add(forward);
      if (keysRef.current['KeyS']) moveDir.sub(forward);
      if (keysRef.current['KeyA']) moveDir.sub(right);
      if (keysRef.current['KeyD']) moveDir.add(right);
      if (moveDir.lengthSq() > 0) moveDir.normalize().multiplyScalar(speed);

      // ---- Gravity & Jump ----
      p.vel.y += GRAVITY * dt;

      if (keysRef.current['Space'] && p.isGrounded) {
        p.vel.y = JUMP_VEL;
        p.isGrounded = false;
      }

      // ---- Apply movement with collision ----
      const newPos = p.pos.clone();
      // X axis
      const nextX = newPos.x + moveDir.x * dt;
      if (!checkCollision({ x: nextX, z: newPos.z })) newPos.x = nextX;
      // Z axis
      const nextZ = newPos.z + moveDir.z * dt;
      if (!checkCollision({ x: newPos.x, z: nextZ })) newPos.z = nextZ;
      // Y axis
      newPos.y += p.vel.y * dt;

      // Floor collision
      if (newPos.y <= 0) {
        newPos.y = 0;
        p.vel.y = 0;
        p.isGrounded = true;
      }

      // Map bounds
      newPos.x = Math.max(MAP_BOUNDS.min, Math.min(MAP_BOUNDS.max, newPos.x));
      newPos.z = Math.max(MAP_BOUNDS.min, Math.min(MAP_BOUNDS.max, newPos.z));
      p.pos.copy(newPos);

      // ---- Camera ----
      camera.position.x = p.pos.x;
      camera.position.z = p.pos.z;
      camera.rotation.order = 'YXZ';
      camera.rotation.y = p.yaw;
      camera.rotation.x = p.pitch;

      // ---- Weapon viewmodel sway ----
      if (gunGroupRef.current) {
        const t = now * 0.001;
        const isMoving = moveDir.lengthSq() > 0.1;
        const bobScale = isMoving ? 1 : 0.15;
        gunGroupRef.current.position.x = 0.2 + Math.sin(t * 3) * 0.004 * bobScale;
        gunGroupRef.current.position.y = -0.15 + Math.sin(t * 4.5) * 0.003 * bobScale;
      }

      // ---- Animate other player models (walk) ----
      const nowSec = now * 0.001;
      otherPlayerMeshes.current.forEach((mesh, pid) => {
        const target = playerTargets.current.get(pid);
        if (target) {
          mesh.position.x += (target.x - mesh.position.x) * dt * 12;
          mesh.position.y += (target.y - mesh.position.y) * dt * 12;
          mesh.position.z += (target.z - mesh.position.z) * dt * 12;
          let dRot = target.rotY - mesh.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          mesh.rotation.y += dRot * dt * 12;
          // Detect if moving for walk animation
          const dx = target.x - (target.prevX || target.x);
          const dz = target.z - (target.prevZ || target.z);
          const isMoving = (dx * dx + dz * dz) > 0.001;
          animatePlayerWalk(mesh, nowSec, isMoving);
        }
      });

      // ---- Position sync ----
      posUpdateTimer += dt;
      if (posUpdateTimer > 0.05) {
        posUpdateTimer = 0;
        updatePlayerPosition(roomId, playerId, { x: p.pos.x, y: p.pos.y, z: p.pos.z }, p.yaw);
      }

      renderer.render(scene, camera);
    };
    animFrameRef.current = requestAnimationFrame(loop);

    // ====== CLEANUP ======
    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', onResize);
      mount.removeEventListener('click', onClick);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      mount.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      removePlayerFromRoom(roomId, playerId);
      if (document.exitPointerLock) document.exitPointerLock();
    };
  }, [roomId, team]);

  // ====== REALTIME SUBSCRIPTIONS ======
  useEffect(() => {
    const channel = supabase.channel(`room-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` }, (payload) => {
        if (payload.eventType === 'DELETE') {
          setPlayers(prev => prev.filter(p => p.player_id !== payload.old.player_id));
          const mesh = otherPlayerMeshes.current.get(payload.old.player_id);
          if (mesh && sceneRef.current) {
            sceneRef.current.remove(mesh);
            otherPlayerMeshes.current.delete(payload.old.player_id);
            playerTargets.current.delete(payload.old.player_id);
          }
          return;
        }
        const newData = payload.new as PlayerData;
        if (newData.player_id === playerId) {
          // Self update from server (damage received)
          if (newData.health !== playerRef.current.health) {
            const serverHealth = newData.health;
            const damageTaken = playerRef.current.health - serverHealth;
            if (damageTaken > 0) {
              const timeSinceSpawn = Date.now() - playerRef.current.spawnTime;
              if (timeSinceSpawn < playerRef.current.spawnProtection) return;
              let actualDamage = damageTaken;
              const curArmor = playerRef.current.armor;
              if (curArmor > 0) {
                const absorb = Math.min(curArmor, Math.floor(damageTaken * 0.5));
                playerRef.current.armor -= absorb;
                setArmor(playerRef.current.armor);
                actualDamage = damageTaken - absorb;
              }
              const finalHP = Math.max(0, playerRef.current.health - actualDamage);
              playerRef.current.health = finalHP;
              setHealth(finalHP);
              playerRef.current.damageFlash = Date.now();
              updatePlayerHealth(roomId, playerId, finalHP);
            } else {
              playerRef.current.health = serverHealth;
              setHealth(serverHealth);
            }
            if (playerRef.current.health <= 0 && playerRef.current.isAlive) {
              playerRef.current.isAlive = false;
              setIsAlive(false);
              const nd = playerRef.current.deaths + 1;
              playerRef.current.deaths = nd;
              setMyDeaths(nd);
              if (document.exitPointerLock) document.exitPointerLock();
              // Deathmatch: auto-respawn after 3s
              if (gameMode === 'deathmatch') {
                setTimeout(() => handleRespawn(), 3000);
              }
            }
          }
          return;
        }
        // Other players
        const prevTarget = playerTargets.current.get(newData.player_id);
        playerTargets.current.set(newData.player_id, {
          x: newData.pos_x, y: newData.pos_y, z: newData.pos_z, rotY: newData.rot_y,
          prevX: prevTarget?.x ?? newData.pos_x, prevZ: prevTarget?.z ?? newData.pos_z,
        });
        setPlayers(prev => {
          const idx = prev.findIndex(p => p.player_id === newData.player_id);
          const next = idx >= 0 ? prev.map((p, i) => i === idx ? newData : p) : [...prev, newData];
          playersRef.current = next;
          return next;
        });
        if (sceneRef.current) {
          let mesh = otherPlayerMeshes.current.get(newData.player_id);
          if (!mesh) {
            mesh = createPlayerMesh(newData.team as 'ct' | 't');
            mesh.position.set(newData.pos_x, newData.pos_y, newData.pos_z);
            sceneRef.current.add(mesh);
            otherPlayerMeshes.current.set(newData.player_id, mesh);
          }
          mesh.visible = newData.is_alive;
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_events', filter: `room_id=eq.${roomId}` }, (payload) => {
        const evt = payload.new as any;
        if (evt.event_type === 'kill') {
          const killer = playersRef.current.find(p => p.player_id === evt.shooter_id)?.username || (evt.shooter_id === playerId ? username : '???');
          const victim = playersRef.current.find(p => p.player_id === evt.target_id)?.username || (evt.target_id === playerId ? username : '???');
          if (evt.target_id === playerId) setKilledBy(killer);
          addKillFeed(killer, victim, evt.is_headshot);
        }
        if (evt.event_type === 'hit' && evt.target_id === playerId) {
          playerRef.current.damageFlash = Date.now();
        }
      })
      .subscribe();

    // Load existing players
    supabase.from('room_players').select('*').eq('room_id', roomId).then(({ data }) => {
      if (data) {
        const others = data.filter(p => p.player_id !== playerId) as PlayerData[];
        playersRef.current = others;
        setPlayers(others);
        others.forEach(p => {
          if (sceneRef.current) {
            const mesh = createPlayerMesh(p.team as 'ct' | 't');
            mesh.position.set(p.pos_x, p.pos_y, p.pos_z);
            mesh.visible = p.is_alive;
            sceneRef.current.add(mesh);
            otherPlayerMeshes.current.set(p.player_id, mesh);
            playerTargets.current.set(p.player_id, { x: p.pos_x, y: p.pos_y, z: p.pos_z, rotY: p.rot_y, prevX: p.pos_x, prevZ: p.pos_z });
          }
        });
      }
    });

    return () => { supabase.removeChannel(channel); };
  }, [roomId, playerId, addKillFeed, gameMode]);

  // ====== RESPAWN ======
  const handleRespawn = async () => {
    const spawn = getRandomSpawn(team);
    await respawnPlayer(roomId, playerId, team);
    const p = playerRef.current;
    p.pos.set(spawn.x, 0, spawn.z);
    p.vel.set(0, 0, 0);
    p.health = 100; p.armor = 50;
    p.weaponAmmo = [30, 12, 1];
    p.weaponReserve = [300, 60, 0];
    p.currentWeapon = 0;
    p.isAlive = true;
    p.isReloading = false;
    p.isGrounded = true; // Ensure grounded so movement works
    p.currentSpread = 0;
    p.spawnTime = Date.now();
    p.mouseDown = false;
    setHealth(100); setArmor(50);
    setAmmo(30); setReserveAmmo(300);
    setIsAlive(true); setIsReloading(false);
    setKilledBy('');
    setCurrentWeaponName('AK-47'); setCurrentWeaponSlot(1);
    // Reset weapon viewmodels
    weaponModelsRef.current.forEach((m, i) => { m.visible = i === 0; });
    if (mountRef.current) mountRef.current.requestPointerLock();
  };

  // ====== RENDER ======
  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full game-canvas" />

      {/* Click to play overlay */}
      {isAlive && !pointerLockedRef.current && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 pointer-events-none">
          <div className="text-center fps-panel p-8 border border-primary corner-border">
            <p className="text-primary text-xl font-bold uppercase tracking-widest mb-2" style={{ fontFamily: 'Oswald' }}>Clique para Jogar</p>
            <p className="text-muted-foreground text-sm">WASD • Mouse • Click atirar • 1/2/3 armas</p>
          </div>
        </div>
      )}

      {/* Hit marker */}
      {hitMarker && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div style={{
            width: '20px', height: '20px',
            borderTop: '2px solid white', borderBottom: '2px solid white',
            borderLeft: '2px solid white', borderRight: '2px solid white',
            transform: 'rotate(45deg)',
            opacity: 0.9,
          }} />
        </div>
      )}

      {/* Damage flash */}
      {isAlive && playerRef.current.damageFlash > Date.now() - 300 && (
        <div className="absolute inset-0 pointer-events-none z-10"
          style={{ background: 'radial-gradient(ellipse, transparent 40%, hsl(0 80% 40% / 0.4))', animation: 'damage-flash 0.3s ease' }} />
      )}

      {/* Spawn protection indicator */}
      {isAlive && Date.now() - playerRef.current.spawnTime < playerRef.current.spawnProtection && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 pointer-events-none z-10">
          <div className="text-primary text-xs mono tracking-widest fps-panel border border-primary px-3 py-1 animate-pulse">
            ⛊ PROTEÇÃO DE SPAWN
          </div>
        </div>
      )}

      {/* Game mode indicator */}
      <div className="absolute top-4 right-4 pointer-events-none z-10">
        <div className="fps-panel border border-border px-3 py-1 text-xs text-muted-foreground uppercase tracking-widest mono">
          {gameMode === 'deathmatch' ? '⚔ DEATHMATCH' : '🏆 COMPETITIVO'}
        </div>
      </div>

      {isAlive && (
        <GameHUD
          health={health} armor={armor}
          ammo={ammo} reserveAmmo={reserveAmmo}
          team={team} isReloading={isReloading}
          roomCode={roomCode} players={players}
          playerId={playerId} myKills={myKills}
          myDeaths={myDeaths} myUsername={username}
          weaponName={currentWeaponName}
          weaponSlot={currentWeaponSlot}
        />
      )}

      {!isAlive && gameMode !== 'deathmatch' && <DeathScreen killedBy={killedBy} onRespawn={handleRespawn} />}
      {!isAlive && gameMode === 'deathmatch' && (
        <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at center, hsl(0 80% 10% / 0.7), hsl(220 15% 5% / 0.8))' }}>
          <div className="text-center">
            <div className="text-5xl mb-2" style={{ filter: 'drop-shadow(0 0 10px hsl(0 80% 50%))' }}>☠</div>
            <p className="text-destructive text-lg font-bold uppercase tracking-widest" style={{ fontFamily: 'Oswald' }}>ELIMINADO</p>
            <p className="text-muted-foreground text-xs mono mt-2">Respawnando em breve...</p>
          </div>
        </div>
      )}

      <KillFeed entries={killFeed} />

      {/* Enhanced Minimap */}
      {isAlive && (
        <div className="absolute bottom-24 left-4 pointer-events-none z-10">
          <div className="fps-panel border border-border p-1" style={{ width: '140px', height: '140px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: 'hsl(var(--card))', position: 'relative' }}>
              {/* All map structures */}
              {MAP_STRUCTURES.map(([x, , z, w, , d, matType], i) => (
                <div key={i} style={{
                  position: 'absolute',
                  left: `${((x - w / 2 + 30) / 60) * 100}%`,
                  top: `${((z - d / 2 + 30) / 60) * 100}%`,
                  width: `${Math.max((w / 60) * 100, 1)}%`,
                  height: `${Math.max((d / 60) * 100, 1)}%`,
                  background: matType === 2 ? 'hsl(30 40% 30% / 0.5)' : matType === 1 ? 'hsl(210 20% 40% / 0.5)' : 'hsl(var(--muted-foreground) / 0.3)',
                }} />
              ))}
              {/* Direction indicator */}
              <div style={{
                position: 'absolute',
                left: `${((playerRef.current.pos.x + 30) / 60) * 100}%`,
                top: `${((playerRef.current.pos.z + 30) / 60) * 100}%`,
                width: 0, height: 0,
                borderLeft: '3px solid transparent',
                borderRight: '3px solid transparent',
                borderBottom: '8px solid hsl(var(--primary))',
                transform: `translate(-50%, -50%) rotate(${(-playerRef.current.yaw * 180 / Math.PI)}deg)`,
                filter: 'drop-shadow(0 0 2px hsl(var(--primary)))',
              }} />
              {/* Self dot */}
              <div style={{
                position: 'absolute',
                left: `${((playerRef.current.pos.x + 30) / 60) * 100}%`,
                top: `${((playerRef.current.pos.z + 30) / 60) * 100}%`,
                width: '5px', height: '5px',
                background: 'hsl(var(--primary))',
                borderRadius: '50%',
                transform: 'translate(-50%, -50%)',
                boxShadow: '0 0 4px hsl(var(--primary))',
              }} />
              {/* Other players */}
              {players.filter(p => p.is_alive).map(p => (
                <div key={p.player_id} style={{
                  position: 'absolute',
                  left: `${((p.pos_x + 30) / 60) * 100}%`,
                  top: `${((p.pos_z + 30) / 60) * 100}%`,
                  width: '4px', height: '4px',
                  background: p.team === team ? 'hsl(var(--team-ct))' : 'hsl(var(--destructive))',
                  borderRadius: '50%',
                  transform: 'translate(-50%, -50%)',
                }} />
              ))}
            </div>
            {/* Compass labels */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 text-muted-foreground text-[8px] mono">N</div>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-muted-foreground text-[8px] mono">S</div>
            <div className="absolute left-1 top-1/2 -translate-y-1/2 text-muted-foreground text-[8px] mono">W</div>
            <div className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground text-[8px] mono">E</div>
          </div>
        </div>
      )}

      {/* Leave button */}
      <button
        onClick={() => {
          removePlayerFromRoom(roomId, playerId);
          if (document.exitPointerLock) document.exitPointerLock();
          onLeave();
        }}
        className="absolute top-4 left-4 fps-panel border border-border px-3 py-1 text-xs text-muted-foreground uppercase tracking-wider hover:border-destructive hover:text-destructive transition-colors z-20"
      >
        ✕ Sair
      </button>
    </div>
  );
};

export default GameEngine;

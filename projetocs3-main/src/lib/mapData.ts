// Map structure definitions for Counter Pobre
// Each structure: [x, y, z, width, height, depth, materialType]
// materialType: 0=concrete, 1=metal, 2=wood, 3=brick, 4=grass

export type MapStructure = [number, number, number, number, number, number, number];

// Material colors for each type
export const MATERIAL_COLORS: Record<number, number> = {
  0: 0x7a7a7a, // concrete - gray
  1: 0x5a6a7a, // metal - blue-gray
  2: 0x8b6b42, // wood - brown
  3: 0x8b5a3a, // brick - red-brown
  4: 0x4a6a3a, // grass - green
};

export const MATERIAL_EDGE_COLORS: Record<number, number> = {
  0: 0x9a9a9a,
  1: 0x7a8a9a,
  2: 0xa88a5a,
  3: 0xa07050,
  4: 0x5a7a4a,
};

// Complete map layout
export const MAP_STRUCTURES: MapStructure[] = [
  // ===== OUTER WALLS =====
  [-30, 3, 0, 1, 6, 60, 0],     // West wall
  [30, 3, 0, 1, 6, 60, 0],      // East wall
  [0, 3, -30, 60, 6, 1, 0],     // North wall
  [0, 3, 30, 60, 6, 1, 0],      // South wall

  // ===== CT BASE (Northwest) =====
  // CT building - main structure
  [-22, 2, -22, 8, 4, 8, 3],    // CT base building
  [-22, 0.1, -22, 10, 0.2, 10, 0], // CT floor pad
  // CT building windows (gaps in walls simulated by smaller blocks)
  [-18.5, 2.5, -22, 1, 1, 8.2, 1], // CT inner wall
  [-22, 2.5, -18.5, 8.2, 1, 1, 1], // CT inner wall cross
  // CT cover near spawn
  [-24, 1, -16, 3, 2, 1, 2],    // wooden barrier
  [-16, 1, -24, 1, 2, 3, 2],    // wooden barrier

  // ===== T BASE (Southeast) =====
  // T building - main structure  
  [22, 2, 22, 8, 4, 8, 3],      // T base building
  [22, 0.1, 22, 10, 0.2, 10, 0], // T floor pad
  // T building inner walls
  [18.5, 2.5, 22, 1, 1, 8.2, 1],
  [22, 2.5, 18.5, 8.2, 1, 1, 1],
  // T cover near spawn
  [24, 1, 16, 3, 2, 1, 2],
  [16, 1, 24, 1, 2, 3, 2],

  // ===== MID AREA =====
  // Central monument/pillar
  [0, 2.5, 0, 4, 5, 4, 0],      // Central tower
  [0, 0.5, 0, 6, 1, 6, 0],      // Tower base platform

  // Mid cover - scattered crates and walls
  [-4, 0.75, -5, 2, 1.5, 2, 2],  // Wooden crate
  [4, 0.75, 5, 2, 1.5, 2, 2],    // Wooden crate
  [-5, 0.75, 4, 2, 1.5, 1, 2],   // Wooden crate
  [5, 0.75, -4, 1, 1.5, 2, 2],   // Wooden crate
  [0, 1, -8, 1.5, 2, 4, 1],      // Metal wall
  [0, 1, 8, 1.5, 2, 4, 1],       // Metal wall

  // ===== WEST CORRIDOR (Tunnel) =====
  [-20, 2, 0, 2, 4, 12, 0],     // West corridor left wall
  [-14, 2, 0, 2, 4, 12, 0],     // West corridor right wall
  [-17, 4, 0, 8, 0.5, 12, 1],   // West corridor roof (tunnel)
  [-17, 0.75, -4, 1.5, 1.5, 1.5, 2], // Crate inside tunnel
  [-17, 0.75, 3, 1.5, 1.5, 1.5, 2],  // Crate inside tunnel

  // ===== EAST CORRIDOR (Tunnel) =====
  [14, 2, 0, 2, 4, 12, 0],
  [20, 2, 0, 2, 4, 12, 0],
  [17, 4, 0, 8, 0.5, 12, 1],    // Roof
  [17, 0.75, -3, 1.5, 1.5, 1.5, 2],
  [17, 0.75, 4, 1.5, 1.5, 1.5, 2],

  // ===== NORTH BUILDING (Sniper nest) =====
  [0, 2, -20, 10, 4, 6, 3],     // North building
  [0, 4, -20, 10, 0.3, 6, 0],   // Roof
  // Elevated platform inside
  [0, 2, -20, 8, 0.3, 4, 2],    // Elevated floor (sniper platform)
  [-3, 1, -18, 1, 2, 0.5, 2],   // Ramp to platform (approximation)
  [3, 1, -18, 1, 2, 0.5, 2],    // Ramp support

  // ===== SOUTH BUILDING =====
  [0, 2, 20, 10, 4, 6, 3],
  [0, 4, 20, 10, 0.3, 6, 0],
  [0, 2, 20, 8, 0.3, 4, 2],
  [-3, 1, 18, 1, 2, 0.5, 2],
  [3, 1, 18, 1, 2, 0.5, 2],

  // ===== SCATTERED COVER =====
  // Northeast area
  [12, 0.75, -14, 3, 1.5, 1, 1],
  [15, 0.75, -12, 1, 1.5, 3, 1],
  [10, 0.5, -10, 2, 1, 2, 2],

  // Southwest area
  [-12, 0.75, 14, 3, 1.5, 1, 1],
  [-15, 0.75, 12, 1, 1.5, 3, 1],
  [-10, 0.5, 10, 2, 1, 2, 2],

  // Northwest connector
  [-12, 1, -8, 1, 2, 4, 0],
  [-8, 0.5, -12, 2, 1, 1, 2],

  // Southeast connector
  [12, 1, 8, 1, 2, 4, 0],
  [8, 0.5, 12, 2, 1, 1, 2],

  // ===== BARRICADES (thin walls for peeking) =====
  [-7, 0.8, 0, 0.3, 1.6, 3, 1],
  [7, 0.8, 0, 0.3, 1.6, 3, 1],
  [0, 0.8, -7, 3, 1.6, 0.3, 1],
  [0, 0.8, 7, 3, 1.6, 0.3, 1],

  // ===== ELEVATED PLATFORMS (jump-up spots) =====
  [-10, 0.5, -2, 3, 1, 3, 0],   // Platform step 1
  [10, 0.5, 2, 3, 1, 3, 0],     // Platform step 1
];

// Generate AABBs for collision detection
export const MAP_AABBS = MAP_STRUCTURES.map(([x, y, z, w, h, d]) => ({
  minX: x - w / 2, maxX: x + w / 2,
  minY: 0, maxY: y + h / 2,
  minZ: z - d / 2, maxZ: z + d / 2,
}));

// Collision check function
export function checkCollision(pos: { x: number; z: number }, radius = 0.4): boolean {
  for (const aabb of MAP_AABBS) {
    const closestX = Math.max(aabb.minX, Math.min(pos.x, aabb.maxX));
    const closestZ = Math.max(aabb.minZ, Math.min(pos.z, aabb.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

// Spawn positions spread across the map
export const CT_SPAWNS = [
  { x: -22, y: 0, z: -22 },
  { x: -24, y: 0, z: -20 },
  { x: -20, y: 0, z: -24 },
  { x: -18, y: 0, z: -20 },
  { x: -20, y: 0, z: -18 },
  { x: -26, y: 0, z: -22 },
  { x: -22, y: 0, z: -26 },
  { x: -24, y: 0, z: -26 },
];

export const T_SPAWNS = [
  { x: 22, y: 0, z: 22 },
  { x: 24, y: 0, z: 20 },
  { x: 20, y: 0, z: 24 },
  { x: 18, y: 0, z: 20 },
  { x: 20, y: 0, z: 18 },
  { x: 26, y: 0, z: 22 },
  { x: 22, y: 0, z: 26 },
  { x: 24, y: 0, z: 26 },
];

export function getRandomSpawn(team: 'ct' | 't'): { x: number; y: number; z: number } {
  const spawns = team === 'ct' ? CT_SPAWNS : T_SPAWNS;
  const spawn = spawns[Math.floor(Math.random() * spawns.length)];
  return { x: spawn.x + (Math.random() - 0.5) * 2, y: 0, z: spawn.z + (Math.random() - 0.5) * 2 };
}

// Map bounds
export const MAP_BOUNDS = { min: -29, max: 29 };

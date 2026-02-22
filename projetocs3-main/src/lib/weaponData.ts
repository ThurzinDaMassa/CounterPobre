// Weapon definitions for Counter Pobre

export interface WeaponDef {
  id: string;
  name: string;
  slot: number; // 1=primary, 2=secondary, 3=melee
  damage: number;
  headshotDamage: number;
  fireRate: number; // ms between shots
  auto: boolean; // automatic fire when holding mouse
  magSize: number;
  reserveMax: number;
  reloadTime: number; // ms
  range: number; // max effective range
  spread: number; // base spread in radians
  recoilX: number; // horizontal recoil
  recoilY: number; // vertical recoil (pitch up)
  spreadIncrease: number; // spread increase per shot
  spreadRecovery: number; // spread recovery per second
}

export const WEAPONS: Record<string, WeaponDef> = {
  rifle: {
    id: 'rifle',
    name: 'AK-47',
    slot: 1,
    damage: 40,
    headshotDamage: 150,
    fireRate: 100,
    auto: true,
    magSize: 30,
    reserveMax: 300,
    reloadTime: 2500,
    range: 80,
    spread: 0.01,
    recoilX: 0.003,
    recoilY: 0.008,
    spreadIncrease: 0.004,
    spreadRecovery: 0.05,
  },
  pistol: {
    id: 'pistol',
    name: 'Glock-18',
    slot: 2,
    damage: 25,
    headshotDamage: 100,
    fireRate: 180,
    auto: false,
    magSize: 12,
    reserveMax: 60,
    reloadTime: 1800,
    range: 50,
    spread: 0.015,
    recoilX: 0.002,
    recoilY: 0.012,
    spreadIncrease: 0.006,
    spreadRecovery: 0.08,
  },
  knife: {
    id: 'knife',
    name: 'Faca',
    slot: 3,
    damage: 50,
    headshotDamage: 50,
    fireRate: 500,
    auto: false,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    range: 2.5,
    spread: 0,
    recoilX: 0,
    recoilY: 0,
    spreadIncrease: 0,
    spreadRecovery: 0,
  },
};

export const WEAPON_SLOTS: string[] = ['rifle', 'pistol', 'knife'];

export function getWeaponBySlot(slot: number): WeaponDef {
  return WEAPONS[WEAPON_SLOTS[slot - 1]] || WEAPONS.rifle;
}

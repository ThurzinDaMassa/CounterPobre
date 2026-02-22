import { supabase } from "@/integrations/supabase/client";
import { getRandomSpawn } from "./mapData";

export function generateRoomCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export function generatePlayerId(): string {
  const stored = localStorage.getItem('fps_player_id');
  if (stored) return stored;
  const id = `p_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  localStorage.setItem('fps_player_id', id);
  return id;
}

export function getUsername(): string {
  const stored = localStorage.getItem('fps_username');
  if (stored) return stored;
  const names = ['Ghost', 'Shadow', 'Reaper', 'Viper', 'Storm', 'Blade', 'Apex', 'Nova'];
  const name = names[Math.floor(Math.random() * names.length)] + Math.floor(Math.random() * 999);
  localStorage.setItem('fps_username', name);
  return name;
}

export function setUsername(name: string) {
  localStorage.setItem('fps_username', name);
}

export async function createRoom(name: string): Promise<string | null> {
  const code = generateRoomCode();
  const { data, error } = await supabase
    .from('game_rooms')
    .insert({ name, code })
    .select('code')
    .single();
  
  if (error) {
    console.error('Error creating room:', error);
    return null;
  }
  return data.code;
}

export async function joinRoom(code: string): Promise<any | null> {
  const { data, error } = await supabase
    .from('game_rooms')
    .select('*')
    .eq('code', code.toUpperCase())
    .eq('status', 'waiting')
    .single();
  
  if (error || !data) return null;
  return data;
}

export async function addPlayerToRoom(roomId: string, playerId: string, username: string, team: 'ct' | 't') {
  const { error } = await supabase
    .from('room_players')
    .insert({
      room_id: roomId,
      player_id: playerId,
      username,
      team,
      health: 100,
      ammo: 30,
      reserve_ammo: 90,
      is_alive: true,
    });
  
  if (error) console.error('Error adding player:', error);
  return !error;
}

export async function updatePlayerPosition(
  roomId: string,
  playerId: string,
  pos: { x: number; y: number; z: number },
  rotY: number
) {
  await supabase
    .from('room_players')
    .update({ pos_x: pos.x, pos_y: pos.y, pos_z: pos.z, rot_y: rotY })
    .eq('room_id', roomId)
    .eq('player_id', playerId);
}

export async function updatePlayerHealth(roomId: string, playerId: string, health: number) {
  await supabase
    .from('room_players')
    .update({ health, is_alive: health > 0 })
    .eq('room_id', roomId)
    .eq('player_id', playerId);
}

export async function updatePlayerAmmo(roomId: string, playerId: string, ammo: number, reserve: number) {
  await supabase
    .from('room_players')
    .update({ ammo, reserve_ammo: reserve })
    .eq('room_id', roomId)
    .eq('player_id', playerId);
}

export async function recordGameEvent(
  roomId: string,
  eventType: 'shot' | 'hit' | 'kill' | 'respawn' | 'chat',
  data: {
    shooterId?: string;
    targetId?: string;
    damage?: number;
    isHeadshot?: boolean;
    posX?: number;
    posY?: number;
    posZ?: number;
    message?: string;
  }
) {
  await supabase.from('game_events').insert({
    room_id: roomId,
    event_type: eventType,
    shooter_id: data.shooterId,
    target_id: data.targetId,
    damage: data.damage,
    is_headshot: data.isHeadshot,
    pos_x: data.posX,
    pos_y: data.posY,
    pos_z: data.posZ,
    message: data.message,
  });
}

export async function respawnPlayer(roomId: string, playerId: string, team: 'ct' | 't') {
  const spawnPos = getSpawnPosition(team);
  await supabase
    .from('room_players')
    .update({
      health: 100,
      ammo: 30,
      reserve_ammo: 90,
      is_alive: true,
      pos_x: spawnPos.x,
      pos_y: spawnPos.y,
      pos_z: spawnPos.z,
    })
    .eq('room_id', roomId)
    .eq('player_id', playerId);
  
  await recordGameEvent(roomId, 'respawn', { shooterId: playerId });
}

export function getSpawnPosition(team: 'ct' | 't'): { x: number; y: number; z: number } {
  return getRandomSpawn(team);
}

export async function removePlayerFromRoom(roomId: string, playerId: string) {
  await supabase
    .from('room_players')
    .delete()
    .eq('room_id', roomId)
    .eq('player_id', playerId);
}

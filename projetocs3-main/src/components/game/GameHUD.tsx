import React, { useState, useEffect } from 'react';

interface GameHUDProps {
  health: number;
  armor: number;
  ammo: number;
  reserveAmmo: number;
  team: 'ct' | 't';
  isReloading: boolean;
  roomCode: string;
  players: any[];
  playerId: string;
  myKills: number;
  myDeaths: number;
  myUsername: string;
  weaponName?: string;
  weaponSlot?: number;
}

const GameHUD: React.FC<GameHUDProps> = ({ health, armor, ammo, reserveAmmo, team, isReloading, roomCode, players, playerId, myKills, myDeaths, myUsername, weaponName = 'AK-47', weaponSlot = 1 }) => {
  const healthColor = health > 60 ? 'hsl(var(--health-full))' : health > 30 ? 'hsl(45 90% 55%)' : 'hsl(var(--health-low))';
  const ctPlayers = players.filter(p => p.team === 'ct');
  const tPlayers = players.filter(p => p.team === 't');
  const [showScoreboard, setShowScoreboard] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // All players including self for scoreboard
  const allPlayers = [
    { player_id: playerId, username: myUsername, team, kills: myKills, deaths: myDeaths, health, is_alive: health > 0 },
    ...players
  ].sort((a, b) => b.kills - a.kills);

  return (
    <>
      {/* Crosshair */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
        <div className="relative">
          <div className="absolute" style={{ 
            left: '-12px', top: '50%', transform: 'translateY(-50%)',
            width: '8px', height: '2px', background: 'hsl(var(--crosshair))',
            boxShadow: '0 0 4px hsl(var(--crosshair) / 0.8)'
          }} />
          <div className="absolute" style={{ 
            right: '-12px', top: '50%', transform: 'translateY(-50%)',
            width: '8px', height: '2px', background: 'hsl(var(--crosshair))',
            boxShadow: '0 0 4px hsl(var(--crosshair) / 0.8)'
          }} />
          <div className="absolute" style={{ 
            top: '-12px', left: '50%', transform: 'translateX(-50%)',
            width: '2px', height: '8px', background: 'hsl(var(--crosshair))',
            boxShadow: '0 0 4px hsl(var(--crosshair) / 0.8)'
          }} />
          <div className="absolute" style={{ 
            bottom: '-12px', left: '50%', transform: 'translateX(-50%)',
            width: '2px', height: '8px', background: 'hsl(var(--crosshair))',
            boxShadow: '0 0 4px hsl(var(--crosshair) / 0.8)'
          }} />
          <div className="crosshair-dot" />
        </div>
      </div>

      {/* Bottom HUD */}
      <div className="absolute bottom-0 left-0 right-0 pointer-events-none z-10" style={{ background: 'linear-gradient(transparent, hsl(var(--hud-bg) / 0.9))' }}>
        <div className="flex items-end justify-between p-4">
          {/* Health */}
          <div className="fps-panel border border-border p-3 min-w-[180px]">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs text-muted-foreground uppercase tracking-widest">Vida</span>
              <span className="text-xs mono ml-auto" style={{ color: healthColor }}>{health} HP</span>
            </div>
            <div className="h-2 bg-muted rounded-none overflow-hidden mb-2">
              <div
                className="h-full health-bar-fill transition-all duration-300"
                style={{ width: `${health}%`, background: healthColor, boxShadow: `0 0 8px ${healthColor}` }}
              />
            </div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs text-muted-foreground uppercase tracking-widest">Colete</span>
              <span className="text-xs mono ml-auto" style={{ color: 'hsl(210 80% 60%)' }}>{armor}</span>
            </div>
            <div className="h-1.5 bg-muted rounded-none overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${armor}%`, background: 'hsl(210 80% 55%)', boxShadow: '0 0 6px hsl(210 80% 55% / 0.6)' }}
              />
            </div>
          </div>

          {/* Center info */}
          <div className="text-center">
            <div className={`text-sm font-bold uppercase tracking-widest mb-1 ${team === 'ct' ? 'team-ct' : 'team-t'}`} style={{fontFamily:'Oswald'}}>
              {team === 'ct' ? '◆ CT' : '▼ T'}
            </div>
            <div className="text-xs text-muted-foreground mono">{roomCode}</div>
            <div className="flex gap-3 mt-1 text-xs mono justify-center">
              <span className="text-primary">K: {myKills}</span>
              <span className="text-muted-foreground">/</span>
              <span className="text-destructive">D: {myDeaths}</span>
            </div>
          </div>

          {/* Ammo & Weapon */}
          <div className="fps-panel border border-border p-3 min-w-[180px] text-right">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs text-muted-foreground uppercase tracking-widest">Munição</span>
              <span className="text-xs mono ml-auto" style={{ color: 'hsl(var(--ammo-color))' }}>{weaponName}</span>
            </div>
            <div className="flex items-center gap-1 mb-1 justify-end text-xs mono text-muted-foreground">
              <span className={weaponSlot === 1 ? 'text-primary' : ''}>1·Rifle</span>
              <span className={weaponSlot === 2 ? 'text-primary' : ''}>2·Pistola</span>
              <span className={weaponSlot === 3 ? 'text-primary' : ''}>3·Faca</span>
            </div>
            {isReloading ? (
              <div className="text-xs uppercase tracking-wider animate-pulse" style={{ color: 'hsl(var(--ammo-color))' }}>Recarregando...</div>
            ) : weaponSlot === 3 ? (
              <div className="text-lg font-bold mono" style={{ color: 'hsl(var(--ammo-color))' }}>∞</div>
            ) : (
              <div className="flex items-baseline gap-1 justify-end">
                <span className="text-2xl font-bold mono" style={{ color: ammo > 5 ? 'hsl(var(--ammo-color))' : 'hsl(var(--destructive))' }}>
                  {ammo}
                </span>
                <span className="text-muted-foreground mono text-sm">/ {reserveAmmo}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Team scoreboard - top center */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-none z-10">
        <div className="fps-panel border border-border px-6 py-2 flex items-center gap-6">
          <div className="text-center">
            <div className="text-xs text-muted-foreground uppercase tracking-wider">CT</div>
            <div className="team-ct text-sm mono">{ctPlayers.length + (team === 'ct' ? 1 : 0)}</div>
          </div>
          <div className="text-muted-foreground text-xs">vs</div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground uppercase tracking-wider">T</div>
            <div className="team-t text-sm mono">{tPlayers.length + (team === 't' ? 1 : 0)}</div>
          </div>
        </div>
      </div>

      {/* TAB Scoreboard hint */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none z-10">
        <div className="text-muted-foreground text-xs mono tracking-widest opacity-40 fps-panel border border-border px-3 py-1">
          [TAB] Placar
        </div>
      </div>

      {/* Scoreboard overlay */}
      {showScoreboard && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="fps-panel border border-border p-0 w-[480px] overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-sm font-bold uppercase tracking-widest" style={{fontFamily:'Oswald'}}>Placar — {roomCode}</span>
            </div>
            {/* CT */}
            <div className="px-3 py-1 text-xs uppercase tracking-widest team-ct border-b border-border bg-background/50">◆ Counter-Terrorist</div>
            {allPlayers.filter(p => p.team === 'ct').map(p => (
              <div key={p.player_id} className={`px-4 py-2 flex items-center text-xs mono border-b border-border/30 ${p.player_id === playerId ? 'bg-primary/10' : ''}`}>
                <span className={`flex-1 ${p.is_alive ? 'text-foreground' : 'text-muted-foreground line-through'}`}>{p.username}{p.player_id === playerId ? ' (você)' : ''}</span>
                <span className="w-10 text-center text-primary font-bold">{p.kills}</span>
                <span className="w-8 text-center text-muted-foreground">/</span>
                <span className="w-10 text-center text-destructive">{p.deaths}</span>
                <span className="w-14 text-right" style={{ color: p.is_alive ? 'hsl(var(--health-full))' : 'hsl(var(--destructive))' }}>
                  {p.is_alive ? `${p.health}HP` : '☠'}
                </span>
              </div>
            ))}
            {/* T */}
            <div className="px-3 py-1 text-xs uppercase tracking-widest team-t border-b border-border bg-background/50">▼ Terrorist</div>
            {allPlayers.filter(p => p.team === 't').map(p => (
              <div key={p.player_id} className={`px-4 py-2 flex items-center text-xs mono border-b border-border/30 ${p.player_id === playerId ? 'bg-primary/10' : ''}`}>
                <span className={`flex-1 ${p.is_alive ? 'text-foreground' : 'text-muted-foreground line-through'}`}>{p.username}{p.player_id === playerId ? ' (você)' : ''}</span>
                <span className="w-10 text-center text-primary font-bold">{p.kills}</span>
                <span className="w-8 text-center text-muted-foreground">/</span>
                <span className="w-10 text-center text-destructive">{p.deaths}</span>
                <span className="w-14 text-right" style={{ color: p.is_alive ? 'hsl(var(--health-full))' : 'hsl(var(--destructive))' }}>
                  {p.is_alive ? `${p.health}HP` : '☠'}
                </span>
              </div>
            ))}
            <div className="px-4 py-1.5 flex text-xs text-muted-foreground mono border-t border-border/40">
              <span className="flex-1">Jogador</span>
              <span className="w-10 text-center">K</span>
              <span className="w-8 text-center"> </span>
              <span className="w-10 text-center">D</span>
              <span className="w-14 text-right">Vida</span>
            </div>
          </div>
        </div>
      )}

      {/* Player list - right side */}
      {players.length > 0 && (
        <div className="absolute top-16 right-4 pointer-events-none z-10 space-y-1">
        {players.map(p => (
            <div key={p.player_id} className={`fps-panel border text-xs px-2 py-1 flex items-center gap-2 ${p.team === 'ct' ? 'border-border' : 'border-border'}`} style={{ borderColor: p.team === 'ct' ? 'hsl(var(--team-ct) / 0.5)' : 'hsl(var(--team-t) / 0.5)' }}>
              <span className={p.team === 'ct' ? 'team-ct' : 'team-t'}>●</span>
              <span className="text-foreground mono">{p.username}</span>
              <span className="text-primary mono text-xs ml-1">{p.kills}K</span>
              <span className={p.is_alive ? 'text-primary' : 'text-destructive'} style={{ marginLeft: 'auto' }}>
                {p.is_alive ? `${p.health}HP` : '☠'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Controls hint */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 pointer-events-none z-10">
        <div className="text-muted-foreground text-xs mono tracking-widest opacity-50">
          R-Recarregar | SHIFT-Agachar | SPACE-Pular | 1/2/3-Armas
        </div>
      </div>
    </>
  );
};

export default GameHUD;


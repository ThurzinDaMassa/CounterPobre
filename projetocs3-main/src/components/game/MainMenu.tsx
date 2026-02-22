import React, { useState } from 'react';
import { createRoom, generatePlayerId, getUsername, setUsername, joinRoom, addPlayerToRoom } from '@/lib/gameUtils';

interface MainMenuProps {
  onEnterGame: (roomId: string, roomCode: string, team: 'ct' | 't', gameMode: 'deathmatch' | 'competitive') => void;
}

type Screen = 'main' | 'mode-select' | 'create' | 'join' | 'team-select';

interface PendingRoom {
  id: string;
  code: string;
  suggestedTeam: 'ct' | 't';
}

const MainMenu: React.FC<MainMenuProps> = ({ onEnterGame }) => {
  const [screen, setScreen] = useState<Screen>('main');
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [username, setUsernameState] = useState(getUsername());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingRoom, setPendingRoom] = useState<PendingRoom | null>(null);
  const [gameMode, setGameMode] = useState<'deathmatch' | 'competitive'>('deathmatch');

  const handleSaveUsername = () => {
    setUsername(username);
  };

  const handleSelectMode = (mode: 'deathmatch' | 'competitive') => {
    setGameMode(mode);
    setScreen('mode-select');
  };

  const handleCreateRoom = async () => {
    if (!roomName.trim()) { setError('Digite o nome da sala'); return; }
    setLoading(true);
    setError('');
    const code = await createRoom(roomName.trim());
    if (!code) { setError('Erro ao criar sala'); setLoading(false); return; }
    
    const { supabase } = await import('@/integrations/supabase/client');
    const { data: room } = await supabase.from('game_rooms').select('id').eq('code', code).single();
    if (!room) { setError('Erro ao obter sala'); setLoading(false); return; }
    
    setLoading(false);
    setPendingRoom({ id: room.id, code, suggestedTeam: 'ct' });
    setScreen('team-select');
  };

  const handleJoinRoom = async () => {
    if (!joinCode.trim()) { setError('Digite o código da sala'); return; }
    setLoading(true);
    setError('');
    const room = await joinRoom(joinCode.trim());
    if (!room) { setError('Sala não encontrada ou já em andamento'); setLoading(false); return; }
    
    const ctSlots = Math.ceil(room.max_players / 2);
    const tSlots = Math.floor(room.max_players / 2);
    let suggested: 'ct' | 't' = 'ct';
    if (room.ct_count >= ctSlots) suggested = 't';
    else if (room.t_count >= tSlots) suggested = 'ct';
    else suggested = room.ct_count <= room.t_count ? 'ct' : 't';
    
    setLoading(false);
    setPendingRoom({ id: room.id, code: room.code, suggestedTeam: suggested });
    setScreen('team-select');
  };

  const handleSelectTeam = async (team: 'ct' | 't') => {
    if (!pendingRoom) return;
    setLoading(true);
    const playerId = generatePlayerId();
    await addPlayerToRoom(pendingRoom.id, playerId, username, team);
    setLoading(false);
    onEnterGame(pendingRoom.id, pendingRoom.code, team, gameMode);
  };

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-background overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(hsl(82 80% 45% / 0.3) 1px, transparent 1px), linear-gradient(90deg, hsl(82 80% 45% / 0.3) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }} />
      </div>
      <div className="absolute inset-0 scanline pointer-events-none opacity-20" />

      {/* Logo */}
      <div className="relative mb-12 text-center">
        <div className="inline-block mb-2">
          <div className="h-1 w-full bg-primary mb-1" />
          <h1 className="text-6xl font-black text-foreground tracking-widest uppercase" style={{ fontFamily: 'Oswald, sans-serif' }}>
            COUNTER<span className="text-primary"> POBRE</span>
          </h1>
          <div className="h-1 w-full bg-primary mt-1" />
        </div>
        <p className="text-muted-foreground text-sm tracking-[0.3em] uppercase mono">FPS Multiplayer Tático</p>
      </div>

      {/* Username */}
      <div className="relative mb-8 corner-border fps-panel p-4 w-80">
        <label className="block text-xs text-muted-foreground uppercase tracking-widest mb-2">Seu Codinome</label>
        <div className="flex gap-2">
          <input
            value={username}
            onChange={e => setUsernameState(e.target.value)}
            onBlur={handleSaveUsername}
            className="flex-1 bg-input border border-border text-foreground px-3 py-2 text-sm uppercase tracking-wider mono focus:border-primary focus:outline-none"
            maxLength={16}
            placeholder="OPERATOR"
          />
          <button onClick={handleSaveUsername} className="px-3 py-2 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider hover:opacity-80 transition-opacity">
            OK
          </button>
        </div>
      </div>

      {/* Main actions - Game Mode Selection */}
      {screen === 'main' && (
        <div className="relative flex flex-col gap-3 w-96">
          <h2 className="text-center text-muted-foreground text-xs uppercase tracking-[0.3em] mb-2">Selecione o Modo de Jogo</h2>
          
          {/* Deathmatch */}
          <button
            onClick={() => handleSelectMode('deathmatch')}
            className="group relative fps-panel border border-border hover:border-primary py-5 px-6 text-left transition-all duration-200 hover:glow-primary"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 border border-accent flex items-center justify-center text-accent font-mono text-2xl" style={{ borderColor: 'hsl(var(--accent))' }}>⚔</div>
              <div className="flex-1">
                <div className="text-foreground font-bold text-lg uppercase tracking-wider" style={{ fontFamily: 'Oswald' }}>Deathmatch</div>
                <div className="text-muted-foreground text-xs tracking-wide">Respawn instantâneo • Team Deathmatch • Ação rápida</div>
              </div>
            </div>
          </button>

          {/* Competitive */}
          <button
            onClick={() => handleSelectMode('competitive')}
            className="group relative fps-panel border border-border hover:border-primary py-5 px-6 text-left transition-all duration-200 hover:glow-primary"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 border flex items-center justify-center font-mono text-2xl" style={{ borderColor: 'hsl(var(--team-ct))', color: 'hsl(var(--team-ct))' }}>🏆</div>
              <div className="flex-1">
                <div className="text-foreground font-bold text-lg uppercase tracking-wider" style={{ fontFamily: 'Oswald' }}>Competitivo</div>
                <div className="text-muted-foreground text-xs tracking-wide">Rounds • Sem respawn • Primeiro a 13 rounds</div>
              </div>
            </div>
          </button>

          <div className="mt-4 text-center">
            <div className="text-muted-foreground text-xs tracking-widest uppercase">
              WASD + Mouse • Click atirar • R recarregar • Space pular • Shift agachar • 1/2/3 armas
            </div>
          </div>
        </div>
      )}

      {/* Mode selected - Create or Join */}
      {screen === 'mode-select' && (
        <div className="relative flex flex-col gap-3 w-80">
          <div className="text-center mb-2">
            <span className="fps-panel border border-primary px-4 py-1 text-xs text-primary uppercase tracking-widest mono">
              {gameMode === 'deathmatch' ? '⚔ DEATHMATCH' : '🏆 COMPETITIVO'}
            </span>
          </div>

          <button
            onClick={() => { setScreen('create'); setError(''); }}
            className="group relative fps-panel border border-border hover:border-primary py-4 px-6 text-left transition-all duration-200 hover:glow-primary"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 border border-primary flex items-center justify-center text-primary font-mono text-sm">▶</div>
              <div>
                <div className="text-foreground font-bold text-lg uppercase tracking-wider" style={{ fontFamily: 'Oswald' }}>Criar Sala</div>
                <div className="text-muted-foreground text-xs tracking-wide">Iniciar nova partida</div>
              </div>
            </div>
          </button>
          
          <button
            onClick={() => { setScreen('join'); setError(''); }}
            className="group relative fps-panel border border-border hover:border-primary py-4 px-6 text-left transition-all duration-200 hover:glow-primary"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 border border-primary flex items-center justify-center text-primary font-mono text-sm">⊕</div>
              <div>
                <div className="text-foreground font-bold text-lg uppercase tracking-wider" style={{ fontFamily: 'Oswald' }}>Entrar em Sala</div>
                <div className="text-muted-foreground text-xs tracking-wide">Usar código da sala</div>
              </div>
            </div>
          </button>

          <button
            onClick={() => setScreen('main')}
            className="mt-2 border border-border py-2 text-sm text-muted-foreground uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
          >
            ← Voltar
          </button>
        </div>
      )}

      {/* Team selection */}
      {screen === 'team-select' && pendingRoom && (
        <div className="relative fps-panel border border-border p-6 w-96 corner-border">
          <h2 className="text-xl font-bold uppercase tracking-wider mb-2 text-center" style={{ fontFamily: 'Oswald' }}>Escolha seu Time</h2>
          <p className="text-muted-foreground text-xs text-center tracking-widest uppercase mb-6">Sala: <span className="text-primary mono">{pendingRoom.code}</span></p>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <button
              onClick={() => handleSelectTeam('ct')}
              disabled={loading}
              className="fps-panel border-2 border-border hover:border-blue-500 p-5 flex flex-col items-center gap-3 transition-all duration-200 group disabled:opacity-50"
              style={{ borderColor: 'hsl(var(--team-ct) / 0.4)' }}
            >
              <div className="text-4xl" style={{ filter: 'drop-shadow(0 0 12px hsl(var(--team-ct)))' }}>◆</div>
              <div className="text-center">
                <div className="text-lg font-black uppercase tracking-widest team-ct" style={{ fontFamily: 'Oswald' }}>CT</div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide">Counter-Terrorist</div>
              </div>
              {pendingRoom.suggestedTeam === 'ct' && (
                <span className="text-xs uppercase tracking-wider text-primary border border-primary px-2 py-0.5">Sugerido</span>
              )}
            </button>
            <button
              onClick={() => handleSelectTeam('t')}
              disabled={loading}
              className="fps-panel border-2 border-border hover:border-orange-500 p-5 flex flex-col items-center gap-3 transition-all duration-200 group disabled:opacity-50"
              style={{ borderColor: 'hsl(var(--team-t) / 0.4)' }}
            >
              <div className="text-4xl" style={{ filter: 'drop-shadow(0 0 12px hsl(var(--team-t)))' }}>▼</div>
              <div className="text-center">
                <div className="text-lg font-black uppercase tracking-widest team-t" style={{ fontFamily: 'Oswald' }}>T</div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide">Terrorist</div>
              </div>
              {pendingRoom.suggestedTeam === 't' && (
                <span className="text-xs uppercase tracking-wider text-primary border border-primary px-2 py-0.5">Sugerido</span>
              )}
            </button>
          </div>
          <button
            onClick={() => { setScreen('mode-select'); setPendingRoom(null); }}
            disabled={loading}
            className="w-full border border-border py-2 text-sm text-muted-foreground uppercase tracking-wider hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Voltar'}
          </button>
        </div>
      )}

      {/* Create room */}
      {screen === 'create' && (
        <div className="relative fps-panel border border-border p-6 w-80 corner-border">
          <h2 className="text-xl font-bold uppercase tracking-wider mb-6" style={{ fontFamily: 'Oswald' }}>Criar Sala</h2>
          <div className="mb-4">
            <label className="block text-xs text-muted-foreground uppercase tracking-widest mb-2">Nome da Sala</label>
            <input
              value={roomName}
              onChange={e => setRoomName(e.target.value)}
              className="w-full bg-input border border-border text-foreground px-3 py-2 text-sm uppercase tracking-wider mono focus:border-primary focus:outline-none"
              placeholder="OPERAÇÃO TEMPESTADE"
              onKeyDown={e => e.key === 'Enter' && handleCreateRoom()}
              autoFocus
            />
          </div>
          {error && <p className="text-destructive text-xs mb-4 uppercase tracking-wide">{error}</p>}
          <div className="flex gap-2">
            <button onClick={() => setScreen('mode-select')} className="flex-1 border border-border py-2 text-sm text-muted-foreground uppercase tracking-wider hover:border-primary hover:text-primary transition-colors">Voltar</button>
            <button onClick={handleCreateRoom} disabled={loading} className="flex-1 bg-primary text-primary-foreground py-2 text-sm font-bold uppercase tracking-wider hover:opacity-80 transition-opacity disabled:opacity-50">
              {loading ? '...' : 'Criar'}
            </button>
          </div>
        </div>
      )}

      {/* Join room */}
      {screen === 'join' && (
        <div className="relative fps-panel border border-border p-6 w-80 corner-border">
          <h2 className="text-xl font-bold uppercase tracking-wider mb-6" style={{ fontFamily: 'Oswald' }}>Entrar em Sala</h2>
          <div className="mb-4">
            <label className="block text-xs text-muted-foreground uppercase tracking-widest mb-2">Código da Sala</label>
            <input
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              className="w-full bg-input border border-border text-foreground px-3 py-2 text-sm uppercase tracking-wider mono focus:border-primary focus:outline-none text-center text-xl"
              placeholder="XXXXXX"
              maxLength={6}
              onKeyDown={e => e.key === 'Enter' && handleJoinRoom()}
              autoFocus
            />
          </div>
          {error && <p className="text-destructive text-xs mb-4 uppercase tracking-wide">{error}</p>}
          <div className="flex gap-2">
            <button onClick={() => setScreen('mode-select')} className="flex-1 border border-border py-2 text-sm text-muted-foreground uppercase tracking-wider hover:border-primary hover:text-primary transition-colors">Voltar</button>
            <button onClick={handleJoinRoom} disabled={loading} className="flex-1 bg-primary text-primary-foreground py-2 text-sm font-bold uppercase tracking-wider hover:opacity-80 transition-opacity disabled:opacity-50">
              {loading ? '...' : 'Entrar'}
            </button>
          </div>
        </div>
      )}

      <div className="absolute bottom-4 right-4 text-muted-foreground text-xs mono">v1.1.0 ALPHA</div>
    </div>
  );
};

export default MainMenu;

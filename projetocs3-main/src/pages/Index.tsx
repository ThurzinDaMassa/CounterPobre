import { useState } from 'react';
import MainMenu from '@/components/game/MainMenu';
import GameEngine from '@/components/game/GameEngine';

const Index = () => {
  const [gameState, setGameState] = useState<{
    roomId: string;
    roomCode: string;
    team: 'ct' | 't';
    gameMode: 'deathmatch' | 'competitive';
  } | null>(null);

  const handleEnterGame = (roomId: string, roomCode: string, team: 'ct' | 't', gameMode: 'deathmatch' | 'competitive') => {
    setGameState({ roomId, roomCode, team, gameMode });
  };

  const handleLeave = () => {
    setGameState(null);
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-background">
      {!gameState ? (
        <MainMenu onEnterGame={handleEnterGame} />
      ) : (
        <GameEngine
          roomId={gameState.roomId}
          roomCode={gameState.roomCode}
          team={gameState.team}
          gameMode={gameState.gameMode}
          onLeave={handleLeave}
        />
      )}
    </div>
  );
};

export default Index;

import React from 'react';

interface DeathScreenProps {
  killedBy: string;
  onRespawn: () => void;
}

const DeathScreen: React.FC<DeathScreenProps> = ({ killedBy, onRespawn }) => {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center z-30 pointer-events-auto"
      style={{ background: 'radial-gradient(ellipse at center, hsl(0 80% 10% / 0.95), hsl(220 15% 5% / 0.98))' }}>
      
      {/* Scanlines on death */}
      <div className="absolute inset-0 scanline opacity-30" />
      
      {/* Death icon */}
      <div className="text-8xl mb-6 opacity-80" style={{ filter: 'drop-shadow(0 0 20px hsl(0 80% 50%))' }}>
        ☠
      </div>
      
      <h1 className="text-5xl font-black text-destructive uppercase tracking-[0.3em] mb-4" 
        style={{ fontFamily: 'Oswald', textShadow: '0 0 30px hsl(0 80% 50%)' }}>
        ELIMINADO
      </h1>
      
      {killedBy && (
        <div className="fps-panel border border-destructive p-4 mb-8 text-center">
          <p className="text-muted-foreground text-xs uppercase tracking-widest mb-1">Eliminado por</p>
          <p className="text-destructive text-2xl font-bold uppercase tracking-wider" style={{ fontFamily: 'Oswald' }}>
            {killedBy}
          </p>
        </div>
      )}
      
      <div className="space-y-3 text-center">
        <button
          onClick={onRespawn}
          className="block w-48 fps-panel border border-primary py-3 text-primary font-bold uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground transition-all duration-200 glow-primary"
          style={{ fontFamily: 'Oswald', fontSize: '1.1rem' }}
        >
          ▶ RESPAWN
        </button>
        
        <p className="text-muted-foreground text-xs mono tracking-widest">
          Pressione para retornar à base
        </p>
      </div>
      
      {/* Death stats placeholder */}
      <div className="absolute bottom-8 flex gap-8">
        <div className="text-center fps-panel border border-border p-3">
          <div className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Time</div>
          <div className="text-foreground text-lg mono">--:--</div>
        </div>
      </div>
    </div>
  );
};

export default DeathScreen;

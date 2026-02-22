import React from 'react';

interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  isHeadshot: boolean;
  timestamp: number;
}

interface KillFeedProps {
  entries: KillFeedEntry[];
}

const KillFeed: React.FC<KillFeedProps> = ({ entries }) => {
  const now = Date.now();
  return (
    <div className="absolute top-16 left-4 z-10 pointer-events-none space-y-1">
      {entries.map(entry => {
        const age = now - entry.timestamp;
        const fadeStart = 3000; // start fading at 3s
        const fadeEnd = 5000;   // fully gone at 5s
        const opacity = age < fadeStart ? 1 : Math.max(0, 1 - (age - fadeStart) / (fadeEnd - fadeStart));
        if (opacity <= 0) return null;
        return (
          <div
            key={entry.id}
            className="kill-feed-item fps-panel border border-border px-3 py-1 flex items-center gap-2 text-xs"
            style={{ opacity, transition: 'opacity 0.3s ease' }}
          >
            <span className="text-foreground mono font-bold">{entry.killer}</span>
            <span className="text-muted-foreground">
              {entry.isHeadshot ? (
                <span style={{ color: 'hsl(var(--headshot))' }}>🎯</span>
              ) : (
                <span style={{ color: 'hsl(var(--destructive))' }}>💥</span>
              )}
            </span>
            <span className="text-muted-foreground mono">{entry.victim}</span>
            {entry.isHeadshot && (
              <span className="text-xs uppercase tracking-wider ml-1" style={{ color: 'hsl(var(--headshot))' }}>HS</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default KillFeed;

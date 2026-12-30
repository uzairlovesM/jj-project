import type { CSSProperties, ReactNode } from 'react';

export function OrbitalRings({
  children,
  rings = 4,
  duration = 12,
  tilt = 72,
  className = '',
}: {
  children?: ReactNode;
  rings?: number;
  duration?: number;
  tilt?: number;
  className?: string;
}) {
  const count = Math.min(6, Math.max(2, Math.round(rings)));

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        isolation: 'isolate',
        overflow: 'hidden',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: -1,
          pointerEvents: 'none',
          display: 'grid',
          placeItems: 'center',
          perspective: '1000px',
        }}
      >
        <div
          style={{
            position: 'absolute',
            width: 42,
            height: 42,
            borderRadius: '999px',
            background: 'radial-gradient(circle at 35% 30%, #fef9c3, #e6c15a 55%, rgba(18,11,34,0.95) 100%)',
            boxShadow: '0 0 60px 12px rgba(230, 193, 90, 0.28), inset 0 0 0 1px rgba(255,255,255,0.22)',
          }}
        />
        {Array.from({ length: count }).map((_, i) => {
          const sizePct = 36 + i * (58 / count);
          const seconds = duration * (1 + i * 0.5);
          const delaySec = -((i * 0.28 + 0.08) % 1) * seconds;
          const lean = (i - (count - 1) / 2) * 8;
          const ringColor = i % 2 === 0 ? '#e6c15a' : '#b794f4';
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                width: `${sizePct}%`,
                aspectRatio: '1 / 1',
                transformStyle: 'preserve-3d',
                transform: `rotateX(${tilt}deg) rotateY(${lean}deg)`,
              } as CSSProperties}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '999px',
                  border: `1px solid ${i % 2 === 0 ? 'rgba(230,193,90,0.28)' : 'rgba(183,148,244,0.26)'}`,
                }}
              />
              <div
                className="nx-orbital-spin"
                style={{
                  position: 'absolute',
                  inset: 0,
                  animationDuration: `${seconds}s`,
                  animationDelay: `${delaySec}s`,
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 0,
                    width: 8,
                    height: 8,
                    borderRadius: '999px',
                    transform: 'translate(-50%, -50%)',
                    background: ringColor,
                    boxShadow: `0 0 14px 3px ${i % 2 === 0 ? 'rgba(230,193,90,0.75)' : 'rgba(183,148,244,0.75)'}`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {children}
    </div>
  );
}

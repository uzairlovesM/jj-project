import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Pro Arcade · Nexora Arena';

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '72px',
          background: 'linear-gradient(135deg, #0d0718 0%, #1c1033 55%, #090512 100%)',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 6, color: '#facc15', fontWeight: 700, marginBottom: 20 }}>
          NEXORA ARENA · PRO ARCADE
        </div>
        <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, marginBottom: 24 }}>
          74+ Chess Variants, Daily Puzzles &amp; Live TV
        </div>
        <div style={{ fontSize: 28, color: '#d8b4fe' }}>
          Play free in your browser — powered by Moddable Chess &amp; Lichess.
        </div>
      </div>
    ),
    { ...size },
  );
}

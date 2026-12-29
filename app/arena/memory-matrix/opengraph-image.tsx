import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Memory Matrix · Nexora Arena';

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
          background: 'linear-gradient(135deg, #0d0718 0%, #1e1330 55%, #090512 100%)',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 6, color: '#facc15', fontWeight: 700, marginBottom: 20 }}>
          NEXORA ARENA · PATTERN PRECISION
        </div>
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.05, marginBottom: 24 }}>
          Memory Matrix
        </div>
        <div style={{ fontSize: 28, color: '#d8b4fe' }}>
          3×3 to 6×6 glowing grids · Classic, Blitz &amp; Zen modes.
        </div>
      </div>
    ),
    { ...size },
  );
}

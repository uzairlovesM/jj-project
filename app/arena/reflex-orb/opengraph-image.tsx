import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Reflex Orb · Nexora Arena';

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
          background: 'linear-gradient(135deg, #10061f 0%, #24103c 55%, #090412 100%)',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 6, color: '#c084fc', fontWeight: 700, marginBottom: 20 }}>
          NEXORA ARENA · 30S REACTION DUEL
        </div>
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.05, marginBottom: 24 }}>
          Reflex Orb
        </div>
        <div style={{ fontSize: 28, color: '#fde047' }}>
          Gold &amp; Prism orbs (+1s) · Live avg ms · Peak combo multipliers.
        </div>
      </div>
    ),
    { ...size },
  );
}

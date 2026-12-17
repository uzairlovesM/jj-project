import { ImageResponse } from 'next/og';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

export function renderNexoraOgImage({
  tag,
  title,
  description,
  footerNote = 'Social quiz campaigns',
}: {
  tag: string;
  title: string;
  description: string;
  footerNote?: string;
}) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'radial-gradient(circle at 85% 15%, #3b1768 0%, #190a2d 48%, #0e051a 100%)',
          color: '#f8f5ff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #ffd700 0%, #c084fc 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#13091f',
                fontWeight: 800,
                fontSize: '24px',
              }}
            >
              N
            </div>
            <span style={{ fontSize: '24px', fontWeight: 700, letterSpacing: '0.14em', color: '#ffd700' }}>
              NEXORA
            </span>
          </div>
          <span
            style={{
              fontSize: '20px',
              fontWeight: 600,
              color: '#ffd700',
              border: '1px solid rgba(255, 215, 0, 0.35)',
              background: 'rgba(255, 215, 0, 0.08)',
              borderRadius: '999px',
              padding: '8px 20px',
            }}
          >
            {tag}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '960px' }}>
          <div style={{ fontSize: '54px', fontWeight: 800, lineHeight: 1.12, color: '#ffffff' }}>
            {title}
          </div>
          <div style={{ fontSize: '26px', lineHeight: 1.4, color: '#d4c9ea' }}>
            {description}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.14)',
            paddingTop: '24px',
            fontSize: '20px',
            color: '#b7a8d4',
          }}
        >
          <span>nexora-xi-pied.vercel.app</span>
          <span style={{ color: '#ffd700' }}>{footerNote}</span>
        </div>
      </div>
    ),
    { ...OG_IMAGE_SIZE },
  );
}

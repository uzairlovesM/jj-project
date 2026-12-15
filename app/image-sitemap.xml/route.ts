import { absoluteUrl } from '@/lib/site';

function xmlEscape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function GET() {
  const pageUrl = absoluteUrl('/');
  const images = [
    { url: absoluteUrl('/nexora-hero-orbit.webp'), title: 'Nexora social quiz campaigns visual', caption: 'Violet network sphere with gold orbit rings representing connections and shared quiz campaigns.' },
    { url: absoluteUrl('/og-nexora.jpg'), title: 'Nexora social quiz campaigns', caption: 'Nexora — your people, your questions, your moment.' },
  ];

  const imageEntries = images.map((image) => `\n    <image:image>\n      <image:loc>${xmlEscape(image.url)}</image:loc>\n      <image:title>${xmlEscape(image.title)}</image:title>\n      <image:caption>${xmlEscape(image.caption)}</image:caption>\n    </image:image>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n  <url>\n    <loc>${xmlEscape(pageUrl)}</loc>${imageEntries}\n  </url>\n</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

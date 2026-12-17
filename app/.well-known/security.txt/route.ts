import { absoluteUrl, SUPPORT_EMAIL } from '@/lib/site';

export function GET() {
  const content = [
    `Contact: mailto:${SUPPORT_EMAIL}`,
    `Contact: ${absoluteUrl('/support')}`,
    `Canonical: ${absoluteUrl('/.well-known/security.txt')}`,
    'Preferred-Languages: en, ur',
    'Expires: 2027-12-31T23:59:59.000Z',
    `Policy: ${absoluteUrl('/privacy')}`,
  ].join('\n') + '\n';

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

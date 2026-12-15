import { headers } from 'next/headers';

type JsonLdProps = { data: Record<string, unknown> };

export async function JsonLd({ data }: JsonLdProps) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  const serialized = JSON.stringify(data).replace(/</g, '\\u003c');

  return <script type="application/ld+json" nonce={nonce}>{serialized}</script>;
}

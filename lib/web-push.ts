import { createPrivateKey, sign } from 'node:crypto';

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  return Buffer.from(pad ? normalized + '='.repeat(4 - pad) : normalized, 'base64');
}

function createVapidAuthorizationHeader(
  endpoint: string,
  subject: string,
  publicKeyBase64Url: string,
  privateKeyBase64Url: string,
): { authorization: string; cryptoKey: string } {
  const origin = new URL(endpoint).origin;
  const header = base64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const payload = base64UrlEncode(JSON.stringify({ aud: origin, exp, sub: subject }));
  const unsignedToken = `${header}.${payload}`;

  const pubRaw = base64UrlDecode(publicKeyBase64Url);
  // Uncompressed P-256 public key is 65 bytes: 0x04 || x (32) || y (32)
  if (pubRaw.length !== 65 || pubRaw[0] !== 0x04) {
    throw new Error('Invalid VAPID public key format.');
  }
  const x = base64UrlEncode(pubRaw.subarray(1, 33));
  const y = base64UrlEncode(pubRaw.subarray(33, 65));
  const d = base64UrlEncode(base64UrlDecode(privateKeyBase64Url));

  const privateKey = createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', x, y, d },
    format: 'jwk',
  });

  // Web Push VAPID JWT requires IEEE P1363 raw 64-byte (r || s) signature
  const signature = sign('sha256', Buffer.from(unsignedToken), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });

  const jwt = `${unsignedToken}.${base64UrlEncode(signature)}`;
  return {
    authorization: `vapid t=${jwt}, k=${publicKeyBase64Url}`,
    cryptoKey: `p256ecdsa=${publicKeyBase64Url}`,
  };
}

export type PushSendResult = {
  ok: boolean;
  status: number;
  gone: boolean;
  error?: string;
};

/**
 * Zero-dependency RFC 8292 VAPID tickle push sender.
 * Wakes up public/sw.js even when Chrome is closed so it fetches fresh live content.
 */
export async function sendWebPushTickle(endpoint: string): Promise<PushSendResult> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || 'mailto:Waheed786dar@gmail.com';

  if (!publicKey || !privateKey) {
    return { ok: false, status: 503, gone: false, error: 'VAPID keys are not configured.' };
  }

  try {
    const { authorization } = createVapidAuthorizationHeader(endpoint, subject, publicKey, privateKey);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        TTL: '86400',
        Urgency: 'normal',
        'Content-Length': '0',
      },
      cache: 'no-store',
    });

    const gone = response.status === 404 || response.status === 410;
    return {
      ok: response.ok,
      status: response.status,
      gone,
      error: response.ok ? undefined : `Push service returned HTTP ${response.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      gone: false,
      error: err instanceof Error ? err.message : 'Push dispatch failed.',
    };
  }
}

import { createPrivateKey, sign } from 'node:crypto';
import { isAllowedPushEndpoint } from '@/lib/api-utils';

const jwtCache = new Map<string, { header: string; expiresAt: number }>();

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
  const cacheKey = `${origin}:${publicKeyBase64Url}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const cached = jwtCache.get(cacheKey);
  if (cached && cached.expiresAt - 600 > nowSec) {
    return {
      authorization: cached.header,
      cryptoKey: `p256ecdsa=${publicKeyBase64Url}`,
    };
  }

  const header = base64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const exp = nowSec + 12 * 60 * 60;
  const payload = base64UrlEncode(JSON.stringify({ aud: origin, exp, sub: subject }));
  const unsignedToken = `${header}.${payload}`;

  const pubRaw = base64UrlDecode(publicKeyBase64Url);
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

  const signature = sign('sha256', Buffer.from(unsignedToken), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });

  const jwt = `${unsignedToken}.${base64UrlEncode(signature)}`;
  const authorization = `vapid t=${jwt}, k=${publicKeyBase64Url}`;
  jwtCache.set(cacheKey, { header: authorization, expiresAt: exp });
  return {
    authorization,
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
 * Zero-dependency RFC 8292 VAPID tickle push sender with SSRF host allowlist,
 * redirect refusal, timeout, and origin-level JWT caching.
 */
export async function sendWebPushTickle(endpoint: string): Promise<PushSendResult> {
  if (!isAllowedPushEndpoint(endpoint)) {
    return { ok: false, status: 400, gone: true, error: 'Disallowed push endpoint host.' };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || 'mailto:support@nexora.invalid';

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
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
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

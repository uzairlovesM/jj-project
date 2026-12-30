import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';
import { FIREBASE_PROJECT_ID } from './config';

if (typeof window !== 'undefined') {
  throw new Error('lib/firebase/verify.ts must only run on the server.');
}

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const MAX_RECENT_AUTH_SECONDS = 5 * 60;

type CachedJwks = {
  keys: Map<string, JsonWebKey>;
  expiresAt: number;
};

let jwksCache: CachedJwks | null = null;

export type VerifiedFirebaseUser = {
  uid: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
  provider: string;
  authTime: number;
};

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const json = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

async function getGoogleJwks(): Promise<Map<string, JsonWebKey>> {
  const now = Date.now();
  if (jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.keys;
  }

  const response = await fetch(GOOGLE_JWKS_URL, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error('Failed to fetch Firebase public signing keys.');
  }

  const cacheControl = response.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.min(Math.max(Number(maxAgeMatch[1]), 60), 3600) * 1000 : 300_000;

  const body = (await response.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  const map = new Map<string, JsonWebKey>();
  for (const key of body.keys ?? []) {
    if (key.kid && key.kty === 'RSA') {
      map.set(key.kid, key);
    }
  }
  jwksCache = { keys: map, expiresAt: now + ttlMs };
  return map;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's RS256 JWKS.
 * Rejects alg:none, HS256 confusion, wrong issuer/audience, expired tokens,
 * missing UID, and optionally stale auth_time (> 5 minutes).
 */
export async function verifyFirebaseIdToken(
  idToken: string,
  options: { requireRecentAuth?: boolean; projectId?: string } = {},
): Promise<VerifiedFirebaseUser | null> {
  if (typeof idToken !== 'string' || idToken.length > 8192) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown; typ?: unknown }>(headerB64);
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const payload = decodeBase64UrlJson<{
    iss?: unknown;
    aud?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    email?: unknown;
    email_verified?: unknown;
    name?: unknown;
    firebase?: { sign_in_provider?: unknown };
  }>(payloadB64);
  if (!payload) return null;

  const expectedProjectId = options.projectId || process.env.FIREBASE_PROJECT_ID || FIREBASE_PROJECT_ID;
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.iss !== expectedIssuer) return null;
  if (payload.aud !== expectedProjectId) return null;
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return null;
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 60) return null;
  if (options.requireRecentAuth && nowSec - payload.auth_time > MAX_RECENT_AUTH_SECONDS) {
    return null;
  }

  const jwks = await getGoogleJwks();
  const jwk = jwks.get(header.kid);
  if (!jwk) return null;

  try {
    const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = Buffer.from(signatureB64, 'base64url');
    const ok = verify('RSA-SHA256', signingInput, publicKey, signature);
    if (!ok) return null;
  } catch {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    name: typeof payload.name === 'string' ? payload.name.slice(0, 120) : null,
    emailVerified: payload.email_verified === true,
    provider:
      typeof payload.firebase?.sign_in_provider === 'string'
        ? payload.firebase.sign_in_provider
        : 'unknown',
    authTime: payload.auth_time,
  };
}

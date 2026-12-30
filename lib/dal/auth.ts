import { createHmac } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { timingSafeEqualStrings } from '@/lib/api-utils';

if (typeof window !== 'undefined') {
  throw new Error('lib/dal/auth.ts must only run on the server.');
}

export const FIREBASE_SESSION_COOKIE_NAME = 'nx_fb_session';
export const FIREBASE_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 hours

export type FirebaseSessionDTO = {
  uid: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
  provider: string;
  issuedAt: number;
  expiresAt: number;
};

function getSessionSecret(): string | null {
  const secret = process.env.FIREBASE_SESSION_SECRET || process.env.FIREBASE_PRIVATE_KEY;
  if (!secret || secret.length < 32) return null;
  return secret;
}

function signPayload(payloadB64: string, secret: string): string {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function sealFirebaseSession(
  user: Omit<FirebaseSessionDTO, 'issuedAt' | 'expiresAt'>,
  maxAgeSeconds = FIREBASE_SESSION_MAX_AGE_SECONDS,
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const dto: FirebaseSessionDTO = {
    uid: user.uid,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerified,
    provider: user.provider,
    issuedAt: nowSec,
    expiresAt: nowSec + maxAgeSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(dto), 'utf8').toString('base64url');
  const signature = signPayload(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export function unsealFirebaseSession(rawCookie: string | undefined): FirebaseSessionDTO | null {
  if (!rawCookie || rawCookie.length > 4096) return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64, secret);
  if (!timingSafeEqualStrings(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<FirebaseSessionDTO>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= nowSec
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      name: typeof parsed.name === 'string' ? parsed.name : null,
      emailVerified: parsed.emailVerified === true,
      provider: typeof parsed.provider === 'string' ? parsed.provider : 'unknown',
      issuedAt: typeof parsed.issuedAt === 'number' ? parsed.issuedAt : nowSec,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

/**
 * Next.js 16 Data Access Layer (DAL) helper memoized per request via React cache().
 * Always returns a minimal safe DTO — never raw tokens or secrets.
 */
export const verifyFirebaseSession = cache(async (): Promise<FirebaseSessionDTO | null> => {
  const cookieStore = await cookies();
  const raw = cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value;
  return unsealFirebaseSession(raw);
});

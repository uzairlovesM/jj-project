import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { timingSafeEqualStrings } from '@/lib/api-utils';

if (typeof window !== 'undefined') {
  throw new Error('lib/auth/otp.ts must only run on the server.');
}

export const OTP_CHALLENGE_COOKIE = 'nx_otp_challenge';
export const OTP_VERIFIED_COOKIE = 'nx_otp_verified';
export const OTP_TTL_SECONDS = 10 * 60; // 10 minutes
export const OTP_VERIFIED_TTL_SECONDS = 15 * 60; // 15 minutes
export const OTP_MAX_ATTEMPTS = 5;

export type OtpChallengePayload = {
  email: string;
  nonce: string;
  codeHash: string;
  attempts: number;
  expiresAt: number;
  sentAt: number;
};

type VerifiedProofPayload = {
  email: string;
  expiresAt: number;
};

function getOtpSecret(): string | null {
  const secret = process.env.FIREBASE_SESSION_SECRET || process.env.OTP_SIGNING_SECRET;
  if (!secret || secret.length < 32) return null;
  return secret;
}

function hmac(input: string, secret: string): string {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

export function generateSixDigitOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashOtpCode(email: string, nonce: string, code: string, secret: string): string {
  return hmac(`otp:${email.toLowerCase()}:${nonce}:${code}`, secret);
}

export function createOtpChallenge(email: string): { code: string; sealed: string } | null {
  const secret = getOtpSecret();
  if (!secret) return null;
  const normalizedEmail = email.trim().toLowerCase();
  const code = generateSixDigitOtp();
  const nonce = randomBytes(16).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: OtpChallengePayload = {
    email: normalizedEmail,
    nonce,
    codeHash: hashOtpCode(normalizedEmail, nonce, code, secret),
    attempts: 0,
    sentAt: nowSec,
    expiresAt: nowSec + OTP_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmac(`challenge:${body}`, secret);
  return { code, sealed: `${body}.${sig}` };
}

export function readOtpChallenge(rawCookie: string | undefined): OtpChallengePayload | null {
  if (!rawCookie || rawCookie.length > 2048) return null;
  const secret = getOtpSecret();
  if (!secret) return null;
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  if (!timingSafeEqualStrings(sig, hmac(`challenge:${body}`, secret))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<OtpChallengePayload>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.email !== 'string' ||
      typeof parsed.nonce !== 'string' ||
      typeof parsed.codeHash !== 'string' ||
      typeof parsed.attempts !== 'number' ||
      typeof parsed.expiresAt !== 'number' ||
      typeof parsed.sentAt !== 'number' ||
      parsed.expiresAt <= nowSec
    ) {
      return null;
    }
    return parsed as OtpChallengePayload;
  } catch {
    return null;
  }
}

export function resealOtpChallenge(payload: OtpChallengePayload): string | null {
  const secret = getOtpSecret();
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmac(`challenge:${body}`, secret);
  return `${body}.${sig}`;
}

export function verifyOtpSubmission(
  payload: OtpChallengePayload,
  email: string,
  code: string,
): boolean {
  const secret = getOtpSecret();
  if (!secret) return false;
  if (!/^\d{6}$/.test(code)) return false;
  if (payload.attempts >= OTP_MAX_ATTEMPTS) return false;
  if (payload.email !== email.trim().toLowerCase()) return false;
  const expected = hashOtpCode(payload.email, payload.nonce, code, secret);
  return timingSafeEqualStrings(expected, payload.codeHash);
}

export function sealOtpVerifiedProof(email: string): string | null {
  const secret = getOtpSecret();
  if (!secret) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: VerifiedProofPayload = {
    email: email.trim().toLowerCase(),
    expiresAt: nowSec + OTP_VERIFIED_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmac(`verified:${body}`, secret);
  return `${body}.${sig}`;
}

export function readOtpVerifiedProof(rawCookie: string | undefined): VerifiedProofPayload | null {
  if (!rawCookie || rawCookie.length > 1024) return null;
  const secret = getOtpSecret();
  if (!secret) return null;
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  if (!timingSafeEqualStrings(sig, hmac(`verified:${body}`, secret))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<VerifiedProofPayload>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.email !== 'string' || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= nowSec) {
      return null;
    }
    return parsed as VerifiedProofPayload;
  } catch {
    return null;
  }
}

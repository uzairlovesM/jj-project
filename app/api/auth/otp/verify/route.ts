import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';
import {
  OTP_CHALLENGE_COOKIE,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_SECONDS,
  OTP_VERIFIED_COOKIE,
  OTP_VERIFIED_TTL_SECONDS,
  readOtpChallenge,
  resealOtpChallenge,
  sealOtpVerifiedProof,
  verifyOtpSubmission,
} from '@/lib/auth/otp';

export const dynamic = 'force-dynamic';

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    if (originUrl.origin === reqUrl.origin) return true;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (appUrl && originUrl.origin === new URL(appUrl).origin) return true;
    return false;
  } catch {
    return false;
  }
}

function getClientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const rate = checkRateLimit(`otp_verify:${getClientKey(request)}`, 15, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please wait and try again.' },
      { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  const body = await parseJsonObject(request);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body?.code === 'string' ? body.code.trim() : '';

  if (!email || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Enter a valid 6-digit verification code.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const cookieStore = await cookies();
  const challenge = readOtpChallenge(cookieStore.get(OTP_CHALLENGE_COOKIE)?.value);
  if (!challenge) {
    return NextResponse.json(
      { error: 'Verification code expired or missing. Please request a new code.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const matched = verifyOtpSubmission(challenge, email, code);
  if (!matched) {
    const nextAttempts = challenge.attempts + 1;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    const response = NextResponse.json(
      {
        error:
          remaining > 0
            ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Maximum attempts reached. Please request a new 6-digit code.',
        attemptsRemaining: remaining,
      },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS },
    );

    if (remaining <= 0) {
      response.cookies.set(OTP_CHALLENGE_COOKIE, '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });
    } else {
      const updated = resealOtpChallenge({ ...challenge, attempts: nextAttempts });
      if (updated) {
        response.cookies.set(OTP_CHALLENGE_COOKIE, updated, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: OTP_TTL_SECONDS,
        });
      }
    }
    return response;
  }

  const verifiedProof = sealOtpVerifiedProof(email);
  if (!verifiedProof) {
    return NextResponse.json({ error: 'Session signing secret is not configured.' }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const response = NextResponse.json({ verified: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  response.cookies.set(OTP_CHALLENGE_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(OTP_VERIFIED_COOKIE, verifiedProof, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: OTP_VERIFIED_TTL_SECONDS,
  });
  return response;
}

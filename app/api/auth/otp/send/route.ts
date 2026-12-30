import { NextResponse } from 'next/server';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';
import { createOtpChallenge, OTP_CHALLENGE_COOKIE, OTP_TTL_SECONDS, readOtpChallenge } from '@/lib/auth/otp';
import { buildOtpEmailHtml, buildOtpEmailText } from '@/lib/email/otp-template';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_COOLDOWN_SECONDS = 60;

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

  const rate = checkRateLimit(`otp_send:${getClientKey(request)}`, 6, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many verification emails requested. Please wait and try again.' },
      { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  const body = await parseJsonObject(request);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const cookieStore = await cookies();
  const existing = readOtpChallenge(cookieStore.get(OTP_CHALLENGE_COOKIE)?.value);
  const nowSec = Math.floor(Date.now() / 1000);
  if (existing && existing.email === email && nowSec - existing.sentAt < RESEND_COOLDOWN_SECONDS) {
    const wait = RESEND_COOLDOWN_SECONDS - (nowSec - existing.sentAt);
    return NextResponse.json(
      { error: `Please wait ${wait} seconds before requesting another code.` },
      { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(wait) } },
    );
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'Nexora Security <onboarding@resend.dev>';
  if (!resendApiKey) {
    return NextResponse.json(
      { error: 'Email delivery is not configured yet. Add RESEND_API_KEY in Vercel environment variables.' },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const challenge = createOtpChallenge(email);
  if (!challenge) {
    return NextResponse.json(
      { error: 'OTP signing secret is not configured on the server.' },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  try {
    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: `${challenge.code} is your Nexora verification code`,
        html: buildOtpEmailHtml(challenge.code, email, 10),
        text: buildOtpEmailText(challenge.code, 10),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!mailRes.ok) {
      return NextResponse.json(
        { error: 'Verification email could not be sent. Please try again.' },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const response = NextResponse.json(
      { sent: true, expiresInSeconds: OTP_TTL_SECONDS, cooldownSeconds: RESEND_COOLDOWN_SECONDS },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );

    response.cookies.set(OTP_CHALLENGE_COOKIE, challenge.sealed, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: OTP_TTL_SECONDS,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Email service timed out. Please try again.' },
      { status: 504, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}

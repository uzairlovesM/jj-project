import { NextResponse } from 'next/server';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';
import { verifyFirebaseIdToken } from '@/lib/firebase/verify';
import {
  FIREBASE_SESSION_COOKIE_NAME,
  FIREBASE_SESSION_MAX_AGE_SECONDS,
  sealFirebaseSession,
  verifyFirebaseSession,
} from '@/lib/dal/auth';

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

export async function GET() {
  const session = await verifyFirebaseSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
  }
  return NextResponse.json(
    {
      authenticated: true,
      user: {
        uid: session.uid,
        email: session.email,
        name: session.name,
        emailVerified: session.emailVerified,
        provider: session.provider,
      },
    },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const rate = checkRateLimit(`fb_session:${getClientKey(request)}`, 20, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many authentication attempts. Please try again later.' },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rate.retryAfterSeconds),
        },
      },
    );
  }

  const body = await parseJsonObject(request);
  const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
  if (!idToken) {
    return NextResponse.json({ error: 'A valid Firebase ID token is required.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  }

  try {
    const verified = await verifyFirebaseIdToken(idToken, { requireRecentAuth: true });
    if (!verified) {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const sealed = sealFirebaseSession({
      uid: verified.uid,
      email: verified.email,
      name: verified.name,
      emailVerified: verified.emailVerified,
      provider: verified.provider,
    });
    if (!sealed) {
      return NextResponse.json(
        { error: 'Session signing secret is not configured on the server.' },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const response = NextResponse.json(
      {
        authenticated: true,
        user: {
          uid: verified.uid,
          email: verified.email,
          name: verified.name,
          emailVerified: verified.emailVerified,
          provider: verified.provider,
        },
      },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );

    response.cookies.set(FIREBASE_SESSION_COOKIE_NAME, sealed, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: FIREBASE_SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Authentication verification failed. Please try again.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403, headers: PRIVATE_NO_STORE_HEADERS });
  }
  const response = NextResponse.json({ authenticated: false }, { headers: PRIVATE_NO_STORE_HEADERS });
  response.cookies.set(FIREBASE_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

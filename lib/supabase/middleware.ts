import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

function buildContentSecurityPolicy(nonce: string) {
  const isDevelopment = process.env.NODE_ENV !== 'production';
  const directives = [
    "default-src 'self'",
    // Omit nonce from script-src so browsers honor 'unsafe-inline' for exact verbatim Monetag <script> snippets in <head>
    `script-src 'self' 'unsafe-inline' https:${isDevelopment ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}' 'unsafe-inline'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "media-src 'self' blob: https:",
    `connect-src 'self' https: wss:${isDevelopment ? ' ws:' : ''}`,
    'frame-src https:',
    "form-action 'self' https://accounts.google.com",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    ...(isDevelopment ? [] : ['upgrade-insecure-requests']),
  ];
  return directives.join('; ');
}

function applyPrivateRobotsHeader(response: NextResponse, pathname: string) {
  const privateRoots = [
    '/api',
    '/auth',
    '/login',
    '/dashboard',
    '/messages',
    '/friends',
    '/notifications',
    '/onboarding',
    '/settings',
    '/profile',
    '/campaigns',
    '/community',
    '/join',
  ];
  if (privateRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`))) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  if (pathname.startsWith('/api/') && pathname !== '/api/health') {
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  }
}

export async function refreshSupabaseSession(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildContentSecurityPolicy(nonce);

  const nextResponse = () => {
    const forwardedHeaders = new Headers(request.headers);
    forwardedHeaders.set('x-nonce', nonce);
    forwardedHeaders.set('Content-Security-Policy', csp);
    const response = NextResponse.next({ request: { headers: forwardedHeaders } });
    response.headers.set('Content-Security-Policy', csp);
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), browsing-topics=()');
    applyPrivateRobotsHeader(response, request.nextUrl.pathname);
    return response;
  };

  let response = nextResponse();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = nextResponse();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const pathname = request.nextUrl.pathname;

  if (claims?.sub && (pathname === '/' || pathname === '/login')) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/dashboard';
    redirectUrl.search = '';
    const redirectResponse = NextResponse.redirect(redirectUrl);
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
    for (const name of ['cache-control', 'expires', 'pragma', 'content-security-policy']) {
      const value = response.headers.get(name);
      if (value) redirectResponse.headers.set(name, value);
    }
    redirectResponse.headers.set('Cache-Control', 'private, no-store');
    return redirectResponse;
  }

  return response;
}

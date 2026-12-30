import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  let appOrigin = request.nextUrl.origin;
  if (configuredOrigin) {
    try {
      appOrigin = new URL(configuredOrigin).origin;
    } catch {
      appOrigin = request.nextUrl.origin;
    }
  }
  const successUrl = new URL('/dashboard', appOrigin);
  const failureUrl = new URL('/login?error=oauth_callback', appOrigin);
  const response = NextResponse.redirect(successUrl);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('Referrer-Policy', 'no-referrer');

  if (!supabaseUrl || !publishableKey) {
    response.headers.set('Location', new URL('/login?error=missing_app_url', appOrigin).toString());
    return response;
  }

  const supabase = createServerClient(supabaseUrl, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        // Keep the request cookie jar in sync for subsequent auth reads in this request.
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        // Most importantly, copy the exchanged session cookies onto the redirect response.
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  const code = request.nextUrl.searchParams.get('code');
  if (code && code.length <= 512) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return response;
  } else {
    // An already-completed session can safely revisit the callback without a code.
    const { data: { user }, error } = await supabase.auth.getUser();
    if (user && !error) return response;
  }

  response.headers.set('Location', failureUrl.toString());
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

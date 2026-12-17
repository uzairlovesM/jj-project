import type { NextRequest } from 'next/server';
import { refreshSupabaseSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|api/profile/cover$|api/appwrite/upload$|api/appwrite/campaign-cover$|favicon.ico|robots.txt|sitemap.xml|image-sitemap.xml|rss.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2|txt)$).*)'],
};

import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isAllowedProfileValue, toPublicErrorMessage, validateProfileBasics } from '@/lib/contracts.mjs';
import { parseJsonObject } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

function ageOnUtcDate(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateValue) return null;
  const today = new Date();
  let age = today.getUTCFullYear() - date.getUTCFullYear();
  if (today.getUTCMonth() < date.getUTCMonth() || (today.getUTCMonth() === date.getUTCMonth() && today.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [parsedBody, userResult] = await Promise.all([
      parseJsonObject(request),
      supabase.auth.getUser(),
    ]);
    if (!parsedBody) return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: RESPONSE_HEADERS });
    const body = parsedBody;
    const user = userResult.data?.user;
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: RESPONSE_HEADERS });

    const basics = validateProfileBasics(body);
    const birthDate = typeof body.birthDate === 'string' ? body.birthDate : '';
    const birthAge = birthDate ? ageOnUtcDate(birthDate) : null;
    if (!isAllowedProfileValue('birth_date_visibility', body.birthDateVisibility)) basics.birthDateVisibility = 'Choose a supported birthday privacy option.';
    if (typeof body.birthdayVisible !== 'boolean') basics.birthdayVisible = 'Choose whether your birthday is visible to friends.';
    if (!birthDate || birthAge === null) basics.birthDate = 'Enter a valid date of birth.';
    else if (birthAge < 13) basics.birthDate = 'Nexora is available to people aged 13 and over.';
    else if (birthAge > 120) basics.birthDate = 'Enter a valid date of birth.';
    const firstError = Object.values(basics)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: basics }, { status: 400, headers: RESPONSE_HEADERS });

    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const { data, error } = await supabase.rpc('complete_profile', {
      p_username: username,
      p_display_name: displayName,
      p_bio: typeof body.bio === 'string' ? body.bio : '',
      p_birth_date: birthDate,
      p_locale: typeof body.locale === 'string' ? body.locale : '',
      p_interests: Array.isArray(body.interests) ? body.interests : [],
      p_birthday_visible: body.birthdayVisible === true,
      p_birth_date_visibility: typeof body.birthDateVisibility === 'string' ? body.birthDateVisibility : '',
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Profile could not be saved. Review the details and try again.') }, { status: 400, headers: RESPONSE_HEADERS });
    return NextResponse.json({ profile: data }, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Profile could not be saved. Check your connection and try again.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [parsedBody, userResult] = await Promise.all([
      parseJsonObject(request),
      supabase.auth.getUser(),
    ]);
    if (!parsedBody) return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: RESPONSE_HEADERS });
    const body = parsedBody;
    const user = userResult.data?.user;
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: RESPONSE_HEADERS });

    const websiteUrl = typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : '';
    const locationLabel = typeof body.locationLabel === 'string' ? body.locationLabel.trim() : '';
    const validation = validateProfileBasics({ ...body, websiteUrl: body.websiteUrl ?? '', locationLabel: body.locationLabel ?? '' });
    const firstError = Object.values(validation)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: validation }, { status: 400, headers: RESPONSE_HEADERS });

    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const { data, error } = await supabase.rpc('update_public_profile_v2', {
      p_username: username,
      p_display_name: displayName,
      p_bio: typeof body.bio === 'string' ? body.bio : '',
      p_locale: typeof body.locale === 'string' ? body.locale : '',
      p_interests: Array.isArray(body.interests) ? body.interests : [],
      p_website_url: websiteUrl || null,
      p_location_label: locationLabel || null,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Profile could not be updated. Review the details and try again.') }, { status: 400, headers: RESPONSE_HEADERS });
    return NextResponse.json({ saved: data }, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Profile could not be updated. Check your connection and try again.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}

import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isAllowedProfileValue, toPublicErrorMessage, validateProfileBasics } from '@/lib/contracts.mjs';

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
    const body = await request.json();
    const basics = validateProfileBasics(body);
    const birthAge = typeof body.birthDate === 'string' ? ageOnUtcDate(body.birthDate) : null;
    if (!isAllowedProfileValue('birth_date_visibility', body.birthDateVisibility)) basics.birthDateVisibility = 'Choose a supported birthday privacy option.';
    if (typeof body.birthdayVisible !== 'boolean') basics.birthdayVisible = 'Choose whether your birthday is visible to friends.';
    if (!body.birthDate || birthAge === null) basics.birthDate = 'Enter a valid date of birth.';
    else if (birthAge < 13) basics.birthDate = 'Nexora is available to people aged 13 and over.';
    else if (birthAge > 120) basics.birthDate = 'Enter a valid date of birth.';
    const firstError = Object.values(basics)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: basics }, { status: 400 });

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });
    const { data, error } = await supabase.rpc('complete_profile', {
      p_username: body.username.trim(),
      p_display_name: body.displayName.trim(),
      p_bio: body.bio ?? '',
      p_birth_date: body.birthDate,
      p_locale: body.locale,
      p_interests: body.interests ?? [],
      p_birthday_visible: body.birthdayVisible === true,
      p_birth_date_visibility: body.birthDateVisibility,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Profile could not be saved. Review the details and try again.') }, { status: 400 });
    return NextResponse.json({ profile: data });
  } catch {
    return NextResponse.json({ error: 'Profile could not be saved. Check your connection and try again.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const validation = validateProfileBasics({ ...body, websiteUrl: body.websiteUrl ?? '', locationLabel: body.locationLabel ?? '' });
    const firstError = Object.values(validation)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: validation }, { status: 400 });
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });
    const { data, error } = await supabase.rpc('update_public_profile_v2', {
      p_username: body.username.trim(),
      p_display_name: body.displayName.trim(),
      p_bio: body.bio ?? '',
      p_locale: body.locale,
      p_interests: body.interests ?? [],
      p_website_url: body.websiteUrl?.trim() || null,
      p_location_label: body.locationLabel?.trim() || null,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Profile could not be updated. Review the details and try again.') }, { status: 400 });
    return NextResponse.json({ saved: data });
  } catch {
    return NextResponse.json({ error: 'Profile could not be updated. Check your connection and try again.' }, { status: 500 });
  }
}

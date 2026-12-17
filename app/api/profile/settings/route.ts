import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage, validateProfileSettings } from '@/lib/contracts.mjs';
import { parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function PUT(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const settings = {
      profileVisibility: body.profileVisibility,
      friendRequestPolicy: body.friendRequestPolicy,
      strangerMessagePolicy: body.strangerMessagePolicy,
      locale: body.locale,
      birthDateVisibility: body.birthDateVisibility,
    };
    const validation = validateProfileSettings(settings);
    const firstError = Object.values(validation)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: validation }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });

    for (const [key, value] of Object.entries({ discoverable: body.discoverable, birthdayVisible: body.birthdayVisible, showOnlineStatus: body.showOnlineStatus, showReadReceipts: body.showReadReceipts })) {
      if (typeof value !== 'boolean') return NextResponse.json({ error: `The ${key} setting must be true or false.` }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    const { data, error } = await supabase.rpc('update_profile_settings_v2', {
      p_profile_visibility: body.profileVisibility,
      p_discoverable: body.discoverable,
      p_friend_request_policy: body.friendRequestPolicy,
      p_stranger_message_policy: body.strangerMessagePolicy,
      p_show_online_status: body.showOnlineStatus,
      p_show_read_receipts: body.showReadReceipts,
      p_locale: body.locale,
      p_birth_date_visibility: body.birthDateVisibility,
      p_birthday_visible: body.birthdayVisible,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Profile settings could not be saved. Review the details and try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ saved: true, effectiveStrangerMessagePolicy: data }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Settings could not be saved. Check your connection and try again.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}

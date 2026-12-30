import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://nexora-xi-pied.vercel.app",
  "http://localhost:3000",
]);

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://nexora-xi-pied.vercel.app",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "private, max-age=15",
    "X-Content-Type-Options": "nosniff",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: corsHeaders(req),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: corsHeaders(req),
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: corsHeaders(req),
      });
    }
    const uid = userData.user.id;

    const [campaignsRes, friendsRes, notifRes, openRoomsRes] = await Promise.all([
      supabase.from("nexora_campaigns").select("id", { count: "exact", head: true }).eq("owner_id", uid),
      supabase
        .from("nexora_friendships")
        .select("id", { count: "exact", head: true })
        .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
        .eq("status", "accepted"),
      supabase
        .from("nexora_notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", uid)
        .is("read_at", null),
      supabase
        .from("nexora_game_rooms")
        .select("id", { count: "exact", head: true })
        .eq("status", "waiting")
        .eq("visibility", "public"),
    ]);

    return new Response(
      JSON.stringify({
        campaigns: campaignsRes.count ?? 0,
        friends: friendsRes.count ?? 0,
        unreadNotifications: notifRes.count ?? 0,
        openPublicRooms: openRoomsRes.count ?? 0,
        generatedAt: new Date().toISOString(),
      }),
      { status: 200, headers: corsHeaders(req) },
    );
  } catch {
    return new Response(JSON.stringify({ error: "Request failed" }), {
      status: 500,
      headers: corsHeaders(req),
    });
  }
});

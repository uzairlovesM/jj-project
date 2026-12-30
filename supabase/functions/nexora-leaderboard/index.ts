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
    "Cache-Control": "private, max-age=30",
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

    const today = new Date().toISOString().slice(0, 10);
    const [scoresRes, roomsRes] = await Promise.all([
      supabase
        .from("nexora_word_race_scores")
        .select("profile_id, attempts, solved, duration_ms, race_date")
        .eq("race_date", today)
        .eq("solved", true)
        .order("attempts", { ascending: true })
        .order("duration_ms", { ascending: true })
        .limit(10),
      supabase
        .from("nexora_game_rooms")
        .select("id", { count: "exact", head: true })
        .eq("status", "waiting")
        .eq("visibility", "public"),
    ]);

    if (scoresRes.error || roomsRes.error) {
      return new Response(JSON.stringify({ error: "Leaderboard unavailable" }), {
        status: 500,
        headers: corsHeaders(req),
      });
    }

    return new Response(
      JSON.stringify({
        date: today,
        openPublicRooms: roomsRes.count ?? 0,
        topWordRace: scoresRes.data ?? [],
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

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/microsoft_teams";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const TEAMS_KEY = Deno.env.get("MICROSOFT_TEAMS_API_KEY");
  if (!LOVABLE_API_KEY || !TEAMS_KEY) {
    return new Response(JSON.stringify({ error: "Teams connector not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    let teamId: string | null = null;
    if (req.method === "POST") {
      try {
        const body = await req.json();
        teamId = body?.teamId || null;
      } catch { /* no body */ }
    } else {
      teamId = new URL(req.url).searchParams.get("teamId");
    }
    const headers = {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TEAMS_KEY,
    };

    if (teamId) {
      const r = await fetch(`${GATEWAY_URL}/teams/${teamId}/channels`, { headers });
      const data = await r.json();
      if (!r.ok) throw new Error(`Teams channels failed [${r.status}]: ${JSON.stringify(data)}`);
      return new Response(JSON.stringify({ channels: data.value || [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const r = await fetch(`${GATEWAY_URL}/me/joinedTeams`, { headers });
    const data = await r.json();
    if (!r.ok) throw new Error(`Teams list failed [${r.status}]: ${JSON.stringify(data)}`);
    return new Response(JSON.stringify({ teams: data.value || [] }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

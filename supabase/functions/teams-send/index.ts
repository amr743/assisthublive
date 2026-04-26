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
    const { teamId, channelId, content, isHtml } = await req.json();
    if (!teamId || !channelId || !content) {
      return new Response(JSON.stringify({ error: "teamId, channelId, content required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const r = await fetch(`${GATEWAY_URL}/teams/${teamId}/channels/${channelId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": TEAMS_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: { contentType: isHtml ? "html" : "text", content } }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(`Teams send failed [${r.status}]: ${JSON.stringify(data)}`);
    return new Response(JSON.stringify({ ok: true, message: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

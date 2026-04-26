const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/microsoft_outlook";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OUTLOOK_KEY = Deno.env.get("MICROSOFT_OUTLOOK_API_KEY");
  if (!LOVABLE_API_KEY || !OUTLOOK_KEY) {
    return new Response(JSON.stringify({ error: "Outlook connector not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = new URL(req.url);
    const folder = url.searchParams.get("folder") || "inbox";
    const top = url.searchParams.get("top") || "20";
    const r = await fetch(
      `${GATEWAY_URL}/me/mailFolders/${folder}/messages?$top=${top}&$select=id,subject,from,receivedDateTime,bodyPreview,isRead&$orderby=receivedDateTime desc`,
      { headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "X-Connection-Api-Key": OUTLOOK_KEY } },
    );
    const data = await r.json();
    if (!r.ok) throw new Error(`Outlook list failed [${r.status}]: ${JSON.stringify(data)}`);
    return new Response(JSON.stringify({ messages: data.value || [] }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

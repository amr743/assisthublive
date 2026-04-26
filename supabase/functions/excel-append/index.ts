const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/microsoft_excel";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const EXCEL_KEY = Deno.env.get("MICROSOFT_EXCEL_API_KEY");
  if (!LOVABLE_API_KEY || !EXCEL_KEY) {
    return new Response(JSON.stringify({ error: "Excel connector not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { itemId, tableName, values } = await req.json();
    if (!itemId || !tableName || !Array.isArray(values)) {
      return new Response(JSON.stringify({ error: "itemId, tableName, values[] required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const r = await fetch(
      `${GATEWAY_URL}/me/drive/items/${itemId}/workbook/tables/${tableName}/rows/add`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "X-Connection-Api-Key": EXCEL_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ values }),
      },
    );
    const data = await r.json();
    if (!r.ok) throw new Error(`Excel append failed [${r.status}]: ${JSON.stringify(data)}`);
    return new Response(JSON.stringify({ ok: true, row: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

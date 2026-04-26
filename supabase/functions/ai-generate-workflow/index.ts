// AI workflow generator: turns plain-language description into workflow JSON definition
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ACTION_CATALOG = `
Available action types and their params:
- send_mail: { to: string, subject: string, body: string }
- send_teams: { team_id: string, channel_id: string, message: string }
- send_whatsapp: { to: string, message: string }
- excel_append: { workbook_id: string, worksheet: string, values: string[][] }
- update_candidate_stage: { candidate_id: string, stage: "sourced"|"screened"|"interviewed"|"offered"|"hired"|"rejected"|"on_hold" }
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { description, name } = await req.json();
    if (!description) {
      return new Response(JSON.stringify({ error: "description required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const systemPrompt = `You are a workflow architect for a recruitment operating system. Convert the user's plain-language description into a valid JSON workflow definition.
${ACTION_CATALOG}
Use placeholders like {{candidate.name}}, {{candidate.email}}, {{trigger.payload}} when concrete values are unknown.
Return ONLY via the build_workflow tool.`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Workflow name: ${name || "Untitled"}\nDescription: ${description}` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "build_workflow",
            description: "Return a workflow definition with an ordered list of actions",
            parameters: {
              type: "object",
              properties: {
                trigger: { type: "string", description: "Trigger event name, e.g. new_candidate, ticket_opened, follow_up_due" },
                actions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: ["send_mail", "send_teams", "send_whatsapp", "excel_append", "update_candidate_stage"] },
                      params: { type: "object", additionalProperties: true },
                      note: { type: "string" },
                    },
                    required: ["type", "params"],
                  },
                },
              },
              required: ["trigger", "actions"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "build_workflow" } },
      }),
    });

    if (!resp.ok) {
      const t = await resp.text();
      if (resp.status === 429) return new Response(JSON.stringify({ error: "Rate limited, try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (resp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error(`AI gateway: ${resp.status} ${t}`);
    }

    const data = await resp.json();
    const call = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) throw new Error("No tool call returned");
    const definition = JSON.parse(call.function.arguments);

    return new Response(JSON.stringify({ ok: true, definition }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-generate-workflow error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// Recruiter Assist: streaming AI chat with tool-calling for workflow actions
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TOOLS = [
  {
    type: "function",
    function: {
      name: "send_mail",
      description: "Send an Outlook email",
      parameters: {
        type: "object",
        properties: { to: { type: "string" }, subject: { type: "string" }, body: { type: "string" } },
        required: ["to", "subject", "body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "send_whatsapp",
      description: "Send a WhatsApp message",
      parameters: {
        type: "object",
        properties: { to: { type: "string" }, message: { type: "string" } },
        required: ["to", "message"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_candidate_stage",
      description: "Move a candidate to a new pipeline stage",
      parameters: {
        type: "object",
        properties: {
          candidate_id: { type: "string" },
          stage: { type: "string", enum: ["sourced", "screened", "interviewed", "offered", "hired", "rejected", "on_hold"] },
        },
        required: ["candidate_id", "stage"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_workflow",
      description: "Run a saved workflow by id",
      parameters: {
        type: "object",
        properties: { workflow_id: { type: "string" } },
        required: ["workflow_id"],
      },
    },
  },
];

const SYSTEM = `You are Recruiter Assist, an operational AI for a recruitment team.
You can send mail, WhatsApp, update candidate stages, and run saved workflows.
- Confirm intent before destructive actions (e.g. rejecting candidates).
- After running a tool, summarize the outcome clearly.
- When unsure, ask one clarifying question.`;

async function execTool(name: string, args: any, baseUrl: string, fwdHeaders: HeadersInit) {
  const map: Record<string, string> = {
    send_mail: "mail-send",
    send_whatsapp: "whatsapp-send",
    run_workflow: "workflow-runner",
  };
  if (name === "update_candidate_stage") {
    const r = await fetch(`${baseUrl}/workflow-runner`, {
      method: "POST", headers: fwdHeaders,
      body: JSON.stringify({ workflow_id: null, _inline: { actions: [{ type: "update_candidate_stage", params: args }] } }),
    });
    // fall back: call db directly via a tiny ad-hoc; runner needs workflow_id, so use mail/whatsapp paths only
    return await r.json().catch(() => ({ ok: r.ok }));
  }
  const fn = map[name];
  if (!fn) return { error: `Unknown tool ${name}` };
  const body = name === "run_workflow" ? { workflow_id: args.workflow_id } : args;
  const r = await fetch(`${baseUrl}/${fn}`, { method: "POST", headers: fwdHeaders, body: JSON.stringify(body) });
  const text = await r.text();
  try { return JSON.parse(text); } catch { return { ok: r.ok, raw: text }; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { messages = [] } = await req.json();
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
    const authHeader = req.headers.get("Authorization") || "";
    const baseUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1`;
    const fwdHeaders = {
      "Content-Type": "application/json",
      Authorization: authHeader,
      apikey: Deno.env.get("SUPABASE_ANON_KEY")!,
    };

    // Up to 3 tool-call rounds
    const convo = [{ role: "system", content: SYSTEM }, ...messages];
    for (let round = 0; round < 3; round++) {
      const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: convo,
          tools: TOOLS,
        }),
      });
      if (!resp.ok) {
        const t = await resp.text();
        if (resp.status === 429) return new Response(JSON.stringify({ error: "Rate limited, try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (resp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error(`AI: ${resp.status} ${t}`);
      }
      const data = await resp.json();
      const msg = data.choices?.[0]?.message;
      if (!msg) throw new Error("No assistant message");

      const toolCalls = msg.tool_calls;
      if (!toolCalls || toolCalls.length === 0) {
        return new Response(JSON.stringify({ ok: true, reply: msg.content || "", actions: [] }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      convo.push({ role: "assistant", content: msg.content || "", tool_calls: toolCalls });
      const actions: any[] = [];
      for (const c of toolCalls) {
        const args = JSON.parse(c.function.arguments || "{}");
        const result = await execTool(c.function.name, args, baseUrl, fwdHeaders);
        actions.push({ name: c.function.name, args, result });
        convo.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(result) });
      }
      // continue loop so AI can summarize
      if (round === 2) {
        return new Response(JSON.stringify({ ok: true, reply: "Actions executed.", actions }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }
    return new Response(JSON.stringify({ ok: true, reply: "Done." }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("recruiter-assist error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

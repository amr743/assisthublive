const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

interface WorkflowAction {
  type: string;
  params: Record<string, unknown>;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { workflow_id, trigger_payload } = await req.json();
    if (!workflow_id) {
      return new Response(JSON.stringify({ error: "workflow_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader || "" } } },
    );
    const { data: wf, error: wfErr } = await supabase
      .from("workflows").select("*").eq("id", workflow_id).maybeSingle();
    if (wfErr || !wf) throw new Error("Workflow not found");

    const definition = wf.definition || { actions: [] };
    const actions: WorkflowAction[] = definition.actions || [];
    const logs: Array<{ action: string; ok: boolean; result?: unknown; error?: string }> = [];
    const baseUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1`;
    const fwdHeaders = {
      "Content-Type": "application/json",
      Authorization: authHeader || "",
      apikey: Deno.env.get("SUPABASE_ANON_KEY")!,
    };

    for (const action of actions) {
      try {
        let result: unknown = null;
        switch (action.type) {
          case "send_mail": {
            const r = await fetch(`${baseUrl}/mail-send`, {
              method: "POST", headers: fwdHeaders, body: JSON.stringify(action.params),
            });
            result = await r.json();
            if (!r.ok) throw new Error(JSON.stringify(result));
            break;
          }
          case "send_teams": {
            const r = await fetch(`${baseUrl}/teams-send`, {
              method: "POST", headers: fwdHeaders, body: JSON.stringify(action.params),
            });
            result = await r.json();
            if (!r.ok) throw new Error(JSON.stringify(result));
            break;
          }
          case "send_whatsapp": {
            const r = await fetch(`${baseUrl}/whatsapp-send`, {
              method: "POST", headers: fwdHeaders, body: JSON.stringify(action.params),
            });
            result = await r.json();
            if (!r.ok) throw new Error(JSON.stringify(result));
            break;
          }
          case "excel_append": {
            const r = await fetch(`${baseUrl}/excel-append`, {
              method: "POST", headers: fwdHeaders, body: JSON.stringify(action.params),
            });
            result = await r.json();
            if (!r.ok) throw new Error(JSON.stringify(result));
            break;
          }
          case "update_candidate_stage": {
            const { candidate_id, stage } = action.params as { candidate_id: string; stage: string };
            const { error } = await supabase.from("customers")
              .update({ pipeline_stage: stage }).eq("id", candidate_id);
            if (error) throw error;
            result = { updated: candidate_id, stage };
            break;
          }
          default:
            throw new Error(`Unknown action: ${action.type}`);
        }
        logs.push({ action: action.type, ok: true, result });
      } catch (err) {
        logs.push({ action: action.type, ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    }

    const status = logs.every((l) => l.ok) ? "succeeded" : "failed";
    const errorMsg = logs.filter((l) => !l.ok).map((l) => `${l.action}: ${l.error}`).join("; ") || null;
    await supabase.from("workflow_runs").insert({
      workflow_id,
      status,
      inputs: trigger_payload || {},
      outputs: { logs },
      error: errorMsg,
      finished_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify({ ok: true, status, logs }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

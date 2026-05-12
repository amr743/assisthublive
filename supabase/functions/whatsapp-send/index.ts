import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const WA_TOKEN = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || Deno.env.get("Whatsapp_access_token");
const WA_PHONE_NUMBER_ID =
  Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ||
  Deno.env.get("Whatsapp_phone_number_id") ||
  Deno.env.get("Whats_app_phone_ID");

function normalizePhone(p: string) {
  return (p || "").replace(/[^\d]/g, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { to, body, candidate_id, thread_id } = await req.json();
    if (!to || !body) {
      return new Response(JSON.stringify({ error: "to and body required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!WA_TOKEN || !WA_PHONE_NUMBER_ID) {
      return new Response(JSON.stringify({ error: "WhatsApp not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader || "" } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const phone = normalizePhone(to);

    // Send to Meta Cloud API
    const waRes = await fetch(
      `https://graph.facebook.com/v20.0/${WA_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${WA_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phone,
          type: "text",
          text: { body },
        }),
      },
    );
    const waJson = await waRes.json();
    if (!waRes.ok) {
      console.error("WA send error:", waJson);
      const metaErr = waJson?.error;
      const code = metaErr?.code;
      let hint = metaErr?.message || "WhatsApp API error";
      if (code === 133010) {
        hint = "WhatsApp number not registered with Cloud API. In Meta → WhatsApp → API Setup, register the phone number ID with a 2-step PIN before sending.";
      } else if (code === 131030 || code === 131026) {
        hint = "Recipient phone is not a valid WhatsApp user or not in allowed test recipients (add it under API Setup → To).";
      } else if (code === 131047 || code === 131051) {
        hint = "Outside the 24-hour customer service window — you must send an approved template, not free text.";
      } else if (code === 190) {
        hint = "WhatsApp access token is invalid or expired.";
      }
      // Return 200 so supabase-js exposes the body to the client
      return new Response(JSON.stringify({ ok: false, error: hint, code, details: metaErr }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const waMsgId = waJson.messages?.[0]?.id;

    // Service-role client for upserts
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Ensure thread exists
    let threadId = thread_id;
    if (!threadId) {
      const { data: t } = await admin
        .from("whatsapp_threads")
        .upsert({ phone, customer_id: candidate_id ?? null, last_message_at: new Date().toISOString(), last_message_preview: body }, { onConflict: "phone" })
        .select("id")
        .single();
      threadId = t?.id;
    } else {
      await admin.from("whatsapp_threads").update({
        last_message_at: new Date().toISOString(),
        last_message_preview: body,
      }).eq("id", threadId);
    }

    await admin.from("whatsapp_messages").insert({
      candidate_id: candidate_id ?? null,
      thread_id: threadId,
      direction: "outbound",
      body,
      sender_id: user.id,
      to_phone: phone,
      message_type: "text",
      wa_message_id: waMsgId,
      status: "sent",
      sent_at: new Date().toISOString(),
    });

    return new Response(JSON.stringify({ ok: true, wa_message_id: waMsgId, thread_id: threadId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("whatsapp-send error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hub-signature-256",
};

const VERIFY_TOKEN = Deno.env.get("WHATSAPP_VERIFY_TOKEN");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);

  // Webhook verification (GET)
  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      return new Response(challenge ?? "", { status: 200, headers: corsHeaders });
    }
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const entries = payload.entry ?? [];
    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const contacts = value.contacts ?? [];
        const contactName = contacts[0]?.profile?.name ?? null;

        // Incoming messages
        for (const msg of value.messages ?? []) {
          const fromPhone = msg.from as string;
          const waMsgId = msg.id as string;
          const type = msg.type as string;
          const body = msg.text?.body ?? msg[type]?.caption ?? `[${type}]`;
          const mediaUrl = msg.image?.id || msg.audio?.id || msg.video?.id || msg.document?.id || null;

          // Find linked customer by phone
          const { data: customer } = await admin
            .from("customers")
            .select("id")
            .eq("phone", fromPhone)
            .maybeSingle();

          // Upsert thread
          const { data: thread } = await admin
            .from("whatsapp_threads")
            .upsert({
              phone: fromPhone,
              contact_name: contactName,
              customer_id: customer?.id ?? null,
              last_message_at: new Date().toISOString(),
              last_message_preview: body,
            }, { onConflict: "phone" })
            .select("id, unread_count")
            .single();

          if (thread) {
            await admin.from("whatsapp_threads")
              .update({ unread_count: (thread.unread_count ?? 0) + 1 })
              .eq("id", thread.id);
          }

          // Insert message (idempotent on wa_message_id)
          await admin.from("whatsapp_messages").insert({
            thread_id: thread?.id ?? null,
            candidate_id: customer?.id ?? null,
            direction: "inbound",
            body,
            from_phone: fromPhone,
            message_type: type,
            media_url: mediaUrl,
            wa_message_id: waMsgId,
            status: "received",
            sent_at: new Date(Number(msg.timestamp) * 1000).toISOString(),
          });
        }

        // Status updates
        for (const status of value.statuses ?? []) {
          await admin.from("whatsapp_messages")
            .update({ status: status.status })
            .eq("wa_message_id", status.id);
        }
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("whatsapp-webhook error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 200, // Always 200 to prevent Meta retry storms
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

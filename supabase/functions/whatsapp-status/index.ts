import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Support both naming conventions for the phone number ID secret
const WA_TOKEN = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || Deno.env.get("Whatsapp_access_token");
const WA_PHONE_NUMBER_ID =
  Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ||
  Deno.env.get("Whatsapp_phone_number_id") ||
  Deno.env.get("Whats_app_phone_ID");
const WA_VERIFY_TOKEN = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
const WA_APP_SECRET = Deno.env.get("WHATSAPP_APP_SECRET") || Deno.env.get("Whatsapp_app_secret");

interface Check {
  key: string;
  label: string;
  status: "ok" | "warn" | "error";
  detail: string;
  hint?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // Require auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: claims } = await supabase.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (!claims?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const checks: Check[] = [];
    let phoneInfo: any = null;
    let wabaInfo: any = null;
    let tokenInfo: any = null;

    // 1. Secrets present
    checks.push({
      key: "secret_token",
      label: "WHATSAPP_ACCESS_TOKEN configured",
      status: WA_TOKEN ? "ok" : "error",
      detail: WA_TOKEN ? "Secret is set." : "Secret is missing.",
      hint: WA_TOKEN ? undefined : "Add WHATSAPP_ACCESS_TOKEN in project secrets (Meta → System User → Access Token).",
    });
    checks.push({
      key: "secret_phone",
      label: "WHATSAPP_PHONE_NUMBER_ID configured",
      status: WA_PHONE_NUMBER_ID ? "ok" : "error",
      detail: WA_PHONE_NUMBER_ID
        ? `Using ${Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ? "WHATSAPP_PHONE_NUMBER_ID" : "Whats_app_phone_ID"} → ${WA_PHONE_NUMBER_ID}`
        : "Neither WHATSAPP_PHONE_NUMBER_ID nor Whats_app_phone_ID is set.",
      hint: WA_PHONE_NUMBER_ID ? undefined : "Set WHATSAPP_PHONE_NUMBER_ID (Meta → WhatsApp → API Setup → Phone number ID).",
    });
    checks.push({
      key: "secret_verify",
      label: "WHATSAPP_VERIFY_TOKEN configured",
      status: WA_VERIFY_TOKEN ? "ok" : "warn",
      detail: WA_VERIFY_TOKEN ? "Set." : "Not set — webhook verification will fail.",
    });
    checks.push({
      key: "secret_appsecret",
      label: "WHATSAPP_APP_SECRET configured",
      status: WA_APP_SECRET ? "ok" : "warn",
      detail: WA_APP_SECRET ? "Set." : "Not set — incoming webhook signatures cannot be verified.",
    });

    // 2. Token validity via /debug_token (requires app token, but /me works with user/system tokens too)
    if (WA_TOKEN) {
      try {
        const meRes = await fetch(`https://graph.facebook.com/v20.0/me?access_token=${WA_TOKEN}`);
        tokenInfo = await meRes.json();
        if (meRes.ok) {
          checks.push({
            key: "token_valid",
            label: "Access token is valid",
            status: "ok",
            detail: `Authenticated as ${tokenInfo.name || tokenInfo.id}`,
          });
        } else {
          checks.push({
            key: "token_valid",
            label: "Access token is valid",
            status: "error",
            detail: tokenInfo?.error?.message || "Token rejected by Meta.",
            hint: "Regenerate the System User access token in Meta Business Settings and update WHATSAPP_ACCESS_TOKEN.",
          });
        }
      } catch (e) {
        checks.push({
          key: "token_valid", label: "Access token is valid", status: "error",
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    }

    // 3. Phone number lookup
    if (WA_TOKEN && WA_PHONE_NUMBER_ID) {
      try {
        const url = `https://graph.facebook.com/v20.0/${WA_PHONE_NUMBER_ID}?fields=verified_name,display_phone_number,quality_rating,code_verification_status,name_status,platform_type,throughput,messaging_limit_tier,is_pin_enabled&access_token=${WA_TOKEN}`;
        const r = await fetch(url);
        phoneInfo = await r.json();
        if (r.ok) {
          checks.push({
            key: "phone_lookup",
            label: "Phone number ID resolves",
            status: "ok",
            detail: `${phoneInfo.verified_name || "—"} · ${phoneInfo.display_phone_number || "—"}`,
          });
          // Registration check via is_pin_enabled / platform_type presence
          const registered = phoneInfo.platform_type || phoneInfo.is_pin_enabled !== undefined;
          checks.push({
            key: "phone_registered",
            label: "Phone registered with Cloud API",
            status: registered ? "ok" : "error",
            detail: registered
              ? `platform_type=${phoneInfo.platform_type || "CLOUD_API"}, 2-step PIN ${phoneInfo.is_pin_enabled ? "enabled" : "not enabled"}`
              : "Phone number is not registered with the Cloud API.",
            hint: registered ? undefined : `POST https://graph.facebook.com/v20.0/${WA_PHONE_NUMBER_ID}/register with { messaging_product: "whatsapp", pin: "<6-digit>" }, OR enable 2-step verification in WhatsApp Manager → Phone numbers.`,
          });
          checks.push({
            key: "quality",
            label: "Quality rating",
            status: phoneInfo.quality_rating === "GREEN" ? "ok" : phoneInfo.quality_rating === "RED" ? "error" : "warn",
            detail: `Quality: ${phoneInfo.quality_rating || "UNKNOWN"} · Tier: ${phoneInfo.messaging_limit_tier || "UNKNOWN"}`,
          });
        } else {
          const err = phoneInfo?.error;
          checks.push({
            key: "phone_lookup", label: "Phone number ID resolves", status: "error",
            detail: err?.message || "Lookup failed",
            hint: err?.code === 100
              ? "The phone number ID does not exist or this token cannot see it — confirm it under Meta → WhatsApp → API Setup."
              : err?.code === 190
                ? "Token rejected. Regenerate the access token."
                : "Verify the phone number ID and that the token belongs to the same WABA.",
          });
        }
      } catch (e) {
        checks.push({
          key: "phone_lookup", label: "Phone number ID resolves", status: "error",
          detail: e instanceof Error ? e.message : String(e),
        });
      }

      // 4. WABA alignment — fetch parent business account
      try {
        const r = await fetch(`https://graph.facebook.com/v20.0/${WA_PHONE_NUMBER_ID}?fields=whatsapp_business_account&access_token=${WA_TOKEN}`);
        const j = await r.json();
        if (r.ok && j.whatsapp_business_account) {
          wabaInfo = j.whatsapp_business_account;
          checks.push({
            key: "waba_alignment",
            label: "Token aligned with WABA",
            status: "ok",
            detail: `WABA: ${wabaInfo.name || wabaInfo.id}`,
          });
        } else if (r.ok) {
          checks.push({
            key: "waba_alignment", label: "Token aligned with WABA", status: "warn",
            detail: "Could not read parent WABA — token may lack whatsapp_business_management scope.",
            hint: "Generate the System User token with whatsapp_business_messaging AND whatsapp_business_management permissions.",
          });
        }
      } catch { /* ignore */ }
    }

    const overall: "ok" | "warn" | "error" = checks.some(c => c.status === "error")
      ? "error"
      : checks.some(c => c.status === "warn") ? "warn" : "ok";

    const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/whatsapp-webhook`;

    return new Response(JSON.stringify({
      overall, checks, phoneInfo, wabaInfo, tokenInfo, webhookUrl,
      checked_at: new Date().toISOString(),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("whatsapp-status error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

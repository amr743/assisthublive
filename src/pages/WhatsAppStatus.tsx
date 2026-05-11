import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Copy, ExternalLink, MessageCircleMore } from 'lucide-react';
import { toast } from 'sonner';

interface Check {
  key: string;
  label: string;
  status: 'ok' | 'warn' | 'error';
  detail: string;
  hint?: string;
}
interface StatusResp {
  overall: 'ok' | 'warn' | 'error';
  checks: Check[];
  phoneInfo?: any;
  wabaInfo?: any;
  tokenInfo?: any;
  webhookUrl?: string;
  checked_at?: string;
  error?: string;
}

const StatusIcon = ({ s }: { s: Check['status'] }) =>
  s === 'ok' ? <CheckCircle2 className="h-5 w-5 text-emerald-500" />
  : s === 'warn' ? <AlertTriangle className="h-5 w-5 text-amber-500" />
  : <XCircle className="h-5 w-5 text-destructive" />;

export default function WhatsAppStatus() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<StatusResp | null>(null);

  const run = async () => {
    setLoading(true);
    const { data: res, error } = await supabase.functions.invoke('whatsapp-status', { body: {} });
    if (error) toast.error(error.message);
    setData((res as StatusResp) || { overall: 'error', checks: [], error: error?.message });
    setLoading(false);
  };

  useEffect(() => { run(); }, []);

  const copy = (txt: string) => { navigator.clipboard.writeText(txt); toast.success('Copied'); };

  const overallBadge = data?.overall === 'ok'
    ? <Badge className="bg-emerald-500 hover:bg-emerald-500">All systems operational</Badge>
    : data?.overall === 'warn'
      ? <Badge className="bg-amber-500 hover:bg-amber-500">Warnings</Badge>
      : <Badge variant="destructive">Action required</Badge>;

  return (
    <div className="container mx-auto p-3 sm:p-6 space-y-4 max-w-4xl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <MessageCircleMore className="h-7 w-7" /> WhatsApp API Status
          </h1>
          <p className="text-sm text-muted-foreground">
            Verifies phone number registration, token validity, and WABA alignment.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data && overallBadge}
          <Button onClick={run} disabled={loading} variant="outline" size="sm">
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Re-check
          </Button>
        </div>
      </div>

      {data?.overall === 'error' && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Sending will fail</AlertTitle>
          <AlertDescription>
            Fix the errors below before retrying. The most common cause is an unregistered phone number ID (Meta error 133010).
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Checks</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loading && !data ? (
            <p className="text-sm text-muted-foreground">Running diagnostics…</p>
          ) : data?.checks?.length ? data.checks.map(c => (
            <div key={c.key} className="flex items-start gap-3 p-3 rounded-lg border border-border bg-card">
              <StatusIcon s={c.status} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{c.label}</div>
                <div className="text-xs text-muted-foreground mt-0.5 break-words">{c.detail}</div>
                {c.hint && (
                  <div className="mt-2 text-xs bg-muted/60 rounded-md p-2 border border-border">
                    <span className="font-semibold">Fix: </span>{c.hint}
                  </div>
                )}
              </div>
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">{data?.error || 'No checks returned.'}</p>
          )}
        </CardContent>
      </Card>

      {data?.phoneInfo && !data.phoneInfo.error && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Phone Number Details</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <Detail label="Verified name" value={data.phoneInfo.verified_name} />
            <Detail label="Display number" value={data.phoneInfo.display_phone_number} />
            <Detail label="Quality rating" value={data.phoneInfo.quality_rating} />
            <Detail label="Messaging tier" value={data.phoneInfo.messaging_limit_tier} />
            <Detail label="Platform" value={data.phoneInfo.platform_type} />
            <Detail label="2-step PIN" value={data.phoneInfo.is_pin_enabled ? 'Enabled' : 'Not enabled'} />
            {data.wabaInfo && <Detail label="WABA" value={`${data.wabaInfo.name || ''} (${data.wabaInfo.id})`} />}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Webhook Configuration</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div>
            <div className="text-xs text-muted-foreground mb-1">Callback URL</div>
            <div className="flex gap-2">
              <code className="flex-1 text-xs bg-muted px-3 py-2 rounded-md break-all">{data?.webhookUrl || '—'}</code>
              {data?.webhookUrl && (
                <Button size="sm" variant="outline" onClick={() => copy(data.webhookUrl!)}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            In Meta → WhatsApp → Configuration → Webhook, paste this URL, use your <code>WHATSAPP_VERIFY_TOKEN</code> as the verify token, and subscribe to the <strong>messages</strong> field.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Common Send Failures</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Failure code="133010" title="Phone not registered with Cloud API"
            steps={['Open Meta → WhatsApp → API Setup', 'Confirm the Phone Number ID matches your secret', 'Register with 2-step PIN via POST /{phone-id}/register, or enable 2FA in WhatsApp Manager']} />
          <Failure code="190" title="Invalid or expired access token"
            steps={['Meta Business Settings → Users → System Users', 'Generate a new token with whatsapp_business_messaging + whatsapp_business_management', 'Update WHATSAPP_ACCESS_TOKEN secret']} />
          <Failure code="131030 / 131026" title="Recipient not in allowed test list"
            steps={['In API Setup → To, add the recipient phone number', 'Or move the app to Live mode after Business Verification']} />
          <Failure code="131047 / 131051" title="Outside 24h customer service window"
            steps={['Free-text messages only work within 24h of the user\'s last inbound message', 'Otherwise send an approved template message']} />
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground flex items-center gap-2">
        <a className="inline-flex items-center gap-1 hover:underline" target="_blank" rel="noopener noreferrer"
           href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started">
          Meta Cloud API docs <ExternalLink className="h-3 w-3" />
        </a>
        {data?.checked_at && <span>· Last checked {new Date(data.checked_at).toLocaleTimeString()}</span>}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: any }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value ?? '—'}</div>
    </div>
  );
}

function Failure({ code, title, steps }: { code: string; title: string; steps: string[] }) {
  return (
    <div className="p-3 rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2 mb-1.5">
        <Badge variant="outline" className="font-mono">{code}</Badge>
        <span className="font-medium">{title}</span>
      </div>
      <ol className="list-decimal pl-5 text-xs text-muted-foreground space-y-0.5">
        {steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>
    </div>
  );
}

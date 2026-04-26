import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail as MailIcon } from 'lucide-react';

export default function Mail() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><MailIcon className="h-8 w-8" /> Mail</h1>
        <p className="text-muted-foreground">Send and read emails through your Outlook account</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Outlook integration</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Connect your Microsoft Outlook account from <strong>System Settings → Integrations</strong> to enable inbox, send, and reply directly from AssistHub. Once connected, the AI agent can also send emails on your behalf via workflows.
        </CardContent>
      </Card>
    </div>
  );
}

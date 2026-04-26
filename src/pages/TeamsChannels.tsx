import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MessagesSquare } from 'lucide-react';

export default function TeamsChannels() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><MessagesSquare className="h-8 w-8" /> Teams Channels</h1>
        <p className="text-muted-foreground">Microsoft Teams chat surface for recruitment coordination</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Microsoft Teams integration</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Connect Microsoft Teams from <strong>System Settings → Integrations</strong> to view team channels and post messages from inside AssistHub. Workflows can also auto-post hire announcements and alerts.
        </CardContent>
      </Card>
    </div>
  );
}

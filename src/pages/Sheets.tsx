import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sheet } from 'lucide-react';

export default function Sheets() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><Sheet className="h-8 w-8" /> Online Sheets</h1>
        <p className="text-muted-foreground">Collaborative Excel workbooks for trackers, pipelines, and reports</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Microsoft Excel integration</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Connect Microsoft Excel from <strong>System Settings → Integrations</strong> to list your workbooks, read ranges, and append rows. Workflows can also write to a sheet whenever a candidate stage changes or an interview is held.
        </CardContent>
      </Card>
    </div>
  );
}

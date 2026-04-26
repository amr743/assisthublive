import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sheet, RefreshCw, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

interface Workbook { id: string; name: string; webUrl: string; lastModifiedDateTime: string }

export default function Sheets() {
  const [rows, setRows] = useState<Workbook[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('excel-list', { body: {} });
    setLoading(false);
    if (error || data?.error) return toast.error(error?.message || data?.error || 'Failed to load workbooks');
    setRows(data?.workbooks || []);
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><Sheet className="h-8 w-8" /> Online Sheets</h1>
          <p className="text-muted-foreground">Collaborative Excel workbooks for trackers, pipelines, and reports</p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Your workbooks</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!loading && rows.length === 0 && (
            <p className="text-sm text-muted-foreground">No Excel workbooks found in your OneDrive.</p>
          )}
          {rows.map(w => (
            <div key={w.id} className="flex items-center justify-between border-b border-border py-2 text-sm">
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{w.name}</div>
                <div className="text-xs text-muted-foreground">Modified {new Date(w.lastModifiedDateTime).toLocaleString()}</div>
              </div>
              <a href={w.webUrl} target="_blank" rel="noreferrer">
                <Button variant="ghost" size="sm"><ExternalLink className="mr-1 h-4 w-4" /> Open</Button>
              </a>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

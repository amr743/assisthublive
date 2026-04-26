import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileSignature } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function Contracts() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    supabase.from('contracts').select('*, clients(name)').order('created_at', { ascending: false })
      .then(({ data, error }) => { if (error) toast.error(error.message); else setRows(data || []); });
  }, []);
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><FileSignature className="h-8 w-8" /> Contracts</h1>
        <p className="text-muted-foreground">B2B contract repository, statuses, and renewals</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rows.length === 0 && <p className="text-muted-foreground col-span-full">No contracts yet.</p>}
        {rows.map(c => (
          <Card key={c.id}>
            <CardHeader><CardTitle className="flex items-center justify-between text-lg">{c.title}<Badge variant="outline">{c.status}</Badge></CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-1">
              <div>Client: {c.clients?.name || '—'}</div>
              <div>Value: {c.value} {c.currency}</div>
              <div>Period: {c.start_date || '—'} → {c.end_date || '—'}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

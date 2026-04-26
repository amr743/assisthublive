import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MessageCircleMore } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function WhatsApp() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    supabase.from('whatsapp_messages').select('*').order('sent_at', { ascending: false }).limit(50)
      .then(({ data, error }) => { if (error) toast.error(error.message); else setRows(data || []); });
  }, []);
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><MessageCircleMore className="h-8 w-8" /> WhatsApp</h1>
        <p className="text-muted-foreground">Conversation log with candidates over WhatsApp</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Recent messages</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {rows.length === 0 && <p className="text-sm text-muted-foreground">No WhatsApp messages yet. The channel will populate as recruiters send and receive messages.</p>}
          {rows.map(m => (
            <div key={m.id} className="flex items-start justify-between border-b border-border py-2 text-sm">
              <div className="flex-1">
                <div className="font-medium">{m.body}</div>
                <div className="text-xs text-muted-foreground">{new Date(m.sent_at).toLocaleString()}</div>
              </div>
              <Badge variant={m.direction === 'inbound' ? 'secondary' : 'default'}>{m.direction}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

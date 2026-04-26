import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Mail as MailIcon, Send, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface Message {
  id: string;
  subject: string;
  bodyPreview: string;
  isRead: boolean;
  receivedDateTime: string;
  from?: { emailAddress?: { name?: string; address?: string } };
}

export default function Mail() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ to: '', subject: '', body: '' });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('mail-list', { body: {} });
    setLoading(false);
    if (error || data?.error) {
      toast.error(error?.message || data?.error || 'Failed to load mail');
      return;
    }
    setMessages(data?.messages || []);
  };

  useEffect(() => { load(); }, []);

  const send = async () => {
    if (!form.to || !form.subject || !form.body) return toast.error('All fields required');
    const { data, error } = await supabase.functions.invoke('mail-send', { body: form });
    if (error || data?.error) return toast.error(error?.message || data?.error || 'Send failed');
    toast.success('Email sent');
    setOpen(false);
    setForm({ to: '', subject: '', body: '' });
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><MailIcon className="h-8 w-8" /> Mail</h1>
          <p className="text-muted-foreground">Outlook inbox — read and send from inside AssistHub</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button><Send className="mr-2 h-4 w-4" /> Compose</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New Email</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>To</Label><Input value={form.to} onChange={e => setForm({ ...form, to: e.target.value })} placeholder="recipient@example.com" /></div>
                <div><Label>Subject</Label><Input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>
                <div><Label>Message</Label><Textarea rows={6} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} /></div>
                <Button className="w-full" onClick={send}>Send</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Inbox</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!loading && messages.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No messages found. Make sure your Microsoft Outlook account is connected via the Connectors page.
            </p>
          )}
          {messages.map(m => (
            <div key={m.id} className="flex items-start justify-between border-b border-border py-2 text-sm">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`font-medium truncate ${m.isRead ? '' : 'text-foreground'}`}>{m.subject || '(no subject)'}</span>
                  {!m.isRead && <Badge variant="default" className="text-xs">New</Badge>}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {m.from?.emailAddress?.name || m.from?.emailAddress?.address || 'Unknown'} — {m.bodyPreview}
                </div>
              </div>
              <div className="text-xs text-muted-foreground whitespace-nowrap ml-3">
                {new Date(m.receivedDateTime).toLocaleString()}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

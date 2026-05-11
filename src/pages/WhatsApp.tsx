import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageCircleMore, Send, Search, Plus, Activity } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { formatDistanceToNow, format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

interface Thread {
  id: string;
  phone: string;
  contact_name: string | null;
  customer_id: string | null;
  last_message_at: string;
  last_message_preview: string | null;
  unread_count: number;
}

interface Message {
  id: string;
  thread_id: string | null;
  direction: 'inbound' | 'outbound';
  body: string;
  sent_at: string;
  status: string | null;
  message_type?: string | null;
}

export default function WhatsApp() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const selected = threads.find(t => t.id === selectedId);

  const loadThreads = async () => {
    const { data, error } = await supabase
      .from('whatsapp_threads')
      .select('*')
      .order('last_message_at', { ascending: false });
    if (error) { toast.error(error.message); return; }
    setThreads((data || []) as Thread[]);
  };

  const loadMessages = async (threadId: string) => {
    const { data, error } = await supabase
      .from('whatsapp_messages')
      .select('*')
      .eq('thread_id', threadId)
      .order('sent_at', { ascending: true });
    if (error) { toast.error(error.message); return; }
    setMessages((data || []) as Message[]);
    // Mark thread as read
    await supabase.from('whatsapp_threads').update({ unread_count: 0 }).eq('id', threadId);
  };

  useEffect(() => { loadThreads(); }, []);

  useEffect(() => {
    if (selectedId) loadMessages(selectedId);
  }, [selectedId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  // Realtime
  useEffect(() => {
    const chT = supabase.channel('wa-threads')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'whatsapp_threads' }, () => loadThreads())
      .subscribe();
    const chM = supabase.channel('wa-msgs')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'whatsapp_messages' }, (payload) => {
        const m = payload.new as Message;
        if (m.thread_id && m.thread_id === selectedId) {
          setMessages(prev => prev.some(x => x.id === m.id) ? prev : [...prev, m]);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(chT); supabase.removeChannel(chM); };
  }, [selectedId]);

  const handleSend = async () => {
    if (!selected || !draft.trim() || sending) return;
    setSending(true);
    const body = draft.trim();
    setDraft('');
    const { data, error } = await supabase.functions.invoke('whatsapp-send', {
      body: { to: selected.phone, body, thread_id: selected.id, candidate_id: selected.customer_id },
    });
    if (error || (data && data.ok === false)) {
      toast.error(data?.error || error?.message || 'Failed to send', { duration: 8000 });
      setDraft(body);
    }
    setSending(false);
  };

  const handleNewChat = async () => {
    const phone = newPhone.replace(/[^\d]/g, '');
    if (!phone || !newBody.trim()) { toast.error('Phone and message required'); return; }
    const { data, error } = await supabase.functions.invoke('whatsapp-send', {
      body: { to: phone, body: newBody.trim() },
    });
    if (error || (data && data.ok === false)) {
      toast.error(data?.error || error?.message || 'Failed to send', { duration: 10000 });
      return;
    }
    toast.success('Message sent');
    setNewOpen(false);
    setNewPhone(''); setNewBody('');
    await loadThreads();
    if (data?.thread_id) setSelectedId(data.thread_id);
  };

  const filtered = threads.filter(t => {
    const q = search.toLowerCase();
    return !q || t.phone.includes(q) || (t.contact_name || '').toLowerCase().includes(q);
  });

  const displayName = (t: Thread) => t.contact_name || `+${t.phone}`;
  const initials = (t: Thread) =>
    (t.contact_name || t.phone).split(/\s+/).map(s => s[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="container mx-auto p-3 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
            <MessageCircleMore className="h-7 w-7" /> WhatsApp
          </h1>
          <p className="text-sm text-muted-foreground">Unified inbox for WhatsApp Business</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/whatsapp/status"><Activity className="h-4 w-4" />API Status</Link>
          </Button>
          <Dialog open={newOpen} onOpenChange={setNewOpen}>
          <DialogTrigger asChild>
            <Button className="gap-1.5"><Plus className="h-4 w-4" />New Chat</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Start a new WhatsApp chat</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Phone (with country code, digits only)</Label>
                <Input value={newPhone} onChange={e => setNewPhone(e.target.value)} placeholder="201234567890" />
              </div>
              <div>
                <Label>Message</Label>
                <Input value={newBody} onChange={e => setNewBody(e.target.value)} placeholder="Hello..." />
              </div>
              <Button className="w-full" onClick={handleNewChat}>Send</Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Card className="grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100vh-220px)] min-h-[500px] overflow-hidden">
        {/* Thread list */}
        <div className={`border-r border-border flex flex-col ${selectedId ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-3 border-b border-border">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9 h-9" placeholder="Search chats..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
          <ScrollArea className="flex-1">
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">No conversations yet.</p>
            ) : filtered.map(t => (
              <button key={t.id} onClick={() => setSelectedId(t.id)}
                className={`w-full flex items-center gap-3 p-3 text-left hover:bg-accent/50 border-b border-border ${selectedId === t.id ? 'bg-accent' : ''}`}>
                <Avatar className="h-10 w-10 flex-shrink-0">
                  <AvatarFallback className="bg-primary/10 text-primary text-sm">{initials(t)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-sm truncate">{displayName(t)}</span>
                    <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                      {formatDistanceToNow(new Date(t.last_message_at), { addSuffix: false })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mt-0.5">
                    <span className="text-xs text-muted-foreground truncate">{t.last_message_preview || '—'}</span>
                    {t.unread_count > 0 && (
                      <Badge variant="default" className="ml-2 h-5 min-w-[20px] text-xs px-1.5">{t.unread_count}</Badge>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </ScrollArea>
        </div>

        {/* Conversation */}
        <div className={`flex flex-col ${selectedId ? 'flex' : 'hidden md:flex'}`}>
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              Select a conversation to view messages
            </div>
          ) : (
            <>
              <div className="p-3 border-b border-border flex items-center gap-3">
                <Button variant="ghost" size="sm" className="md:hidden" onClick={() => setSelectedId(null)}>Back</Button>
                <Avatar className="h-9 w-9"><AvatarFallback className="bg-primary/10 text-primary text-sm">{initials(selected)}</AvatarFallback></Avatar>
                <div>
                  <h3 className="font-semibold text-sm">{displayName(selected)}</h3>
                  <p className="text-xs text-muted-foreground">+{selected.phone}</p>
                </div>
              </div>
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2">
                {messages.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground mt-6">No messages yet.</p>
                ) : messages.map(m => {
                  const isOut = m.direction === 'outbound';
                  return (
                    <div key={m.id} className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${isOut ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md'}`}>
                        <div className="whitespace-pre-wrap break-words">{m.body}</div>
                        <div className={`text-[10px] mt-0.5 ${isOut ? 'text-primary-foreground/70 text-right' : 'text-muted-foreground'}`}>
                          {format(new Date(m.sent_at), 'h:mm a')}{isOut && m.status ? ` · ${m.status}` : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="p-3 border-t border-border flex items-end gap-2">
                <Input value={draft} onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder="Type a WhatsApp message..." />
                <Button onClick={handleSend} disabled={!draft.trim() || sending} size="icon"><Send className="h-4 w-4" /></Button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

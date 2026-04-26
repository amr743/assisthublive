import { useState, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Bot, Send, Loader2, Wrench, CheckCircle2, XCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  actions?: { name: string; args: any; result: any }[];
}

const SUGGESTIONS = [
  'Email candidate@example.com a screening invite for Tuesday at 3pm.',
  'Move candidate <id> to the interviewed stage.',
  'Send a WhatsApp reminder to +201234567890 about tomorrow\'s interview.',
  'Run the workflow named "New Candidate Welcome".',
];

export default function RecruiterAssistPanel() {
  const [messages, setMessages] = useState<ChatMsg[]>([
    { role: 'assistant', content: 'Hi! I\'m **Recruiter Assist**. I can send mail, message WhatsApp, update candidate stages, and run your saved workflows. What would you like me to do?' },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content) return;
    setInput('');
    const next: ChatMsg[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('recruiter-assist', {
      body: { messages: next.map(m => ({ role: m.role, content: m.content })) },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      setMessages(m => [...m, { role: 'assistant', content: `⚠️ ${error.message}` }]);
      return;
    }
    setMessages(m => [...m, {
      role: 'assistant',
      content: data?.reply || '(no reply)',
      actions: data?.actions || [],
    }]);
  };

  return (
    <Card className="flex flex-col h-[560px]">
      <CardHeader className="border-b">
        <CardTitle className="text-base flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" /> Recruiter Assist
          <Badge variant="outline" className="ml-auto">AI · tool-enabled</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-border/50 pt-2">
                    {m.actions.map((a, idx) => {
                      const ok = !a.result?.error;
                      return (
                        <div key={idx} className="flex items-center gap-2 text-xs">
                          {ok ? <CheckCircle2 className="h-3 w-3 text-success" /> : <XCircle className="h-3 w-3 text-destructive" />}
                          <Wrench className="h-3 w-3" />
                          <span className="font-mono">{a.name}</span>
                          {a.result?.error && <span className="text-destructive">{a.result.error}</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
            </div>
          )}
        </div>
        {messages.length <= 1 && (
          <div className="px-4 pb-2 flex flex-wrap gap-2">
            {SUGGESTIONS.map(s => (
              <button key={s} onClick={() => send(s)} className="text-xs px-2 py-1 rounded-full border border-border hover:bg-muted transition-colors">
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="border-t p-3 flex items-center gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Tell Recruiter Assist what to do…"
            disabled={busy}
          />
          <Button size="icon" onClick={() => send()} disabled={busy || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

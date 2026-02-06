import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Loader2, X, ChevronRight, Sparkles, Hash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface CopilotMessage {
  role: 'user' | 'assistant';
  content: string;
  data?: any;
}

interface KBCopilotPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onViewArticle: (articleNumber: string) => void;
  categorySlug?: string | null;
}

export function KBCopilotPanel({ isOpen, onClose, onViewArticle, categorySlug }: KBCopilotPanelProps) {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async () => {
    if (!input.trim() || isLoading) return;

    const question = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: question }]);
    setIsLoading(true);

    try {
      const conversationHistory = messages.map(m => ({
        role: m.role,
        content: m.content,
      }));

      const { data, error } = await supabase.functions.invoke('kb-copilot-answer', {
        body: {
          question,
          conversation_history: conversationHistory.slice(-6), // last 3 exchanges
          category_slug: categorySlug || undefined,
        },
      });

      if (error) throw error;

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data?.answer || 'I could not generate a response.',
        data,
      }]);
    } catch (err) {
      console.error('Copilot error:', err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderAnswer = (msg: CopilotMessage) => {
    if (msg.role === 'user') {
      return <p className="text-sm">{msg.content}</p>;
    }

    // Parse [KB-xxx] citations into clickable badges
    const text = msg.content;
    const parts = text.split(/(\[KB-\d{3}\])/g);

    return (
      <div className="space-y-3">
        <div className="text-sm leading-relaxed">
          {parts.map((part, i) => {
            const match = part.match(/^\[(KB-\d{3})\]$/);
            if (match) {
              return (
                <Badge
                  key={i}
                  variant="outline"
                  className="cursor-pointer font-mono text-[10px] mx-0.5 hover:bg-primary/10 border-primary/30 text-primary"
                  onClick={() => onViewArticle(match[1])}
                >
                  <Hash className="h-2 w-2 mr-0.5" />
                  {match[1]}
                </Badge>
              );
            }
            return <span key={i}>{part}</span>;
          })}
        </div>

        {/* Next Actions */}
        {msg.data?.next_actions?.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Next Actions</p>
            {msg.data.next_actions.map((action: any, i: number) => (
              <Card key={i} className="shadow-xs">
                <CardContent className="p-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-[10px] capitalize">{action.type}</Badge>
                    <span className="text-xs font-medium">{action.label}</span>
                  </div>
                  {action.detail && (
                    <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{action.detail}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Cited Articles */}
        {msg.data?.cited_articles?.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Sources</p>
            <div className="flex flex-wrap gap-1">
              {msg.data.cited_articles.map((cite: any, i: number) => (
                <Badge
                  key={i}
                  variant="outline"
                  className="cursor-pointer text-[10px] hover:bg-primary/10"
                  onClick={() => onViewArticle(cite.article_number)}
                >
                  {cite.article_number}: {cite.title}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Confidence */}
        {msg.data?.confidence && (
          <div className="flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-muted-foreground" />
            <span className={cn(
              'text-[10px] font-medium capitalize',
              msg.data.confidence === 'high' ? 'text-success' :
              msg.data.confidence === 'medium' ? 'text-warning' : 'text-muted-foreground'
            )}>
              {msg.data.confidence} confidence
            </span>
          </div>
        )}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="w-96 border-l border-border bg-card flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-sm">KB Copilot</h3>
          <Badge variant="secondary" className="text-[10px]">AI</Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-7 w-7 p-0">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-3" ref={scrollRef}>
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Bot className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">Ask me anything about the KB</p>
              <p className="text-xs mt-1">I'll find relevant articles and provide answers with citations</p>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={cn(
              'flex gap-2',
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            )}>
              <div className={cn(
                'max-w-[85%] rounded-lg p-3',
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted'
              )}>
                {renderAnswer(msg)}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex gap-2">
              <div className="bg-muted rounded-lg p-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Searching knowledge base...
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <Textarea
            placeholder="Ask about policies, workflows, scripts..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            className="min-h-[40px] max-h-[100px] resize-none text-sm"
            rows={1}
          />
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className="h-10 w-10 p-0 flex-shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

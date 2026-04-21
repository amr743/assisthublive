import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, BookOpen, CheckSquare, MessageCircle, Loader2, ClipboardList, Quote } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { VoiceSelector, useVoicePreference } from '@/components/shared/VoiceSelector';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  structured?: {
    situation_type?: string;
    relevant_articles?: string[];
    guidance_steps?: string[];
    suggested_phrases?: { context: string; phrase: string }[];
    quality_checklist?: { attribute: string; action: string }[];
    process_reference?: string;
  };
}

export default function FiveTalkAssist() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: "Hello! I'm 51Talk Assist, your AI Subject Matter Expert. I'm trained on our Knowledge Base, quality guidelines, and CARE sequence. Describe any situation you're facing with a customer, and I'll provide guidance, suggested phrases, and a checklist.",
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { voiceId, setVoiceId } = useVoicePreference();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('fiftyone-talk-assist', {
        body: {
          message: input,
          conversationHistory: messages.slice(-6).map(m => ({ role: m.role, content: m.content })),
        },
      });

      if (error) throw error;

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.response || "I'm sorry, I couldn't process that request.",
        structured: data.structured,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error:', error);
      toast.error('Failed to get response. Please try again.');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: "I apologize, but I'm having trouble connecting. Please try again in a moment.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const renderStructuredResponse = (structured: Message['structured']) => {
    if (!structured) return null;

    return (
      <div className="space-y-4 mt-4">
        {/* Relevant Articles */}
        {structured.relevant_articles && structured.relevant_articles.length > 0 && (
          <div className="bg-secondary/5 rounded-lg p-3 border border-secondary/20">
            <div className="flex items-center gap-2 text-secondary mb-2">
              <BookOpen className="h-4 w-4" />
              <span className="font-medium text-sm">Related Articles</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {structured.relevant_articles.map((article, idx) => (
                <Badge key={idx} variant="outline" className="font-mono bg-secondary/10">
                  {article}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Guidance Steps */}
        {structured.guidance_steps && structured.guidance_steps.length > 0 && (
          <div className="bg-success/5 rounded-lg p-3 border border-success/20">
            <div className="flex items-center gap-2 text-success mb-2">
              <CheckSquare className="h-4 w-4" />
              <span className="font-medium text-sm">Guidance</span>
            </div>
            <ol className="space-y-2 text-sm">
              {structured.guidance_steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-bold text-success">{idx + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Suggested Phrases */}
        {structured.suggested_phrases && structured.suggested_phrases.length > 0 && (
          <div className="bg-primary/5 rounded-lg p-3 border border-primary/20">
            <div className="flex items-center gap-2 text-primary mb-2">
              <Quote className="h-4 w-4" />
              <span className="font-medium text-sm">Suggested Phrases</span>
            </div>
            <div className="space-y-2">
              {structured.suggested_phrases.map((phrase, idx) => (
                <div key={idx} className="text-sm">
                  <span className="text-xs text-muted-foreground uppercase">{phrase.context}:</span>
                  <p className="italic bg-background/50 p-2 rounded mt-1">"{phrase.phrase}"</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quality Checklist */}
        {structured.quality_checklist && structured.quality_checklist.length > 0 && (
          <div className="bg-warning/5 rounded-lg p-3 border border-warning/20">
            <div className="flex items-center gap-2 text-warning mb-2">
              <ClipboardList className="h-4 w-4" />
              <span className="font-medium text-sm">Quality Checklist</span>
            </div>
            <div className="space-y-2">
              {structured.quality_checklist.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm">
                  <div className="w-4 h-4 border border-warning rounded mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="font-medium">{item.attribute}:</span>{' '}
                    <span className="text-muted-foreground">{item.action}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Process Reference */}
        {structured.process_reference && (
          <div className="bg-muted/50 rounded-lg p-3 text-sm">
            <span className="font-medium">📋 Process Reference: </span>
            <span className="text-muted-foreground">{structured.process_reference}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 h-[calc(100vh-10rem)]">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
            <Bot className="h-6 w-6 text-white" />
          </div>
          Recruiter Assist
        </h1>
        <p className="text-muted-foreground">Your AI Subject Matter Expert for call handling</p>
      </div>

      <Card className="flex-1 shadow-md h-full flex flex-col">
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-5 w-5 text-primary" />
                AI Assistant
              </CardTitle>
              <CardDescription>
                Trained on Knowledge Base, quality guidelines, and CARE sequence
              </CardDescription>
            </div>
            <VoiceSelector value={voiceId} onChange={setVoiceId} compact />
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col p-0">
          {/* Messages Area */}
          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            <div className="space-y-4">
              {messages.map((message, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      message.role === 'user'
                        ? 'bg-secondary text-secondary-foreground'
                        : 'bg-gradient-to-br from-primary to-secondary text-white'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <MessageCircle className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>
                  <div
                    className={`flex-1 rounded-xl p-4 max-w-[85%] ${
                      message.role === 'user'
                        ? 'bg-secondary text-secondary-foreground ml-auto'
                        : 'bg-card border shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm whitespace-pre-wrap flex-1">{message.content}</p>
                      {message.role === 'assistant' && (
                        <TextToSpeechButton 
                          text={message.content} 
                          size="sm"
                          voiceId={voiceId}
                          className="flex-shrink-0 mt-0.5"
                        />
                      )}
                    </div>
                    {message.structured && renderStructuredResponse(message.structured)}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex items-start gap-3">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                    <Loader2 className="h-4 w-4 text-white animate-spin" />
                  </div>
                  <div className="bg-card border rounded-xl p-4 shadow-sm">
                    <p className="text-sm text-muted-foreground">Thinking...</p>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Input Area */}
          <div className="p-4 border-t bg-muted/30">
            <div className="flex gap-2">
              <Input
                placeholder="Describe the situation you're facing..."
                className="flex-1"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyPress}
                disabled={isLoading}
              />
              <Button onClick={handleSend} disabled={isLoading || !input.trim()}>
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Press Enter to send • Powered by AI trained on 51Talk processes
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { useState, useRef, useEffect } from 'react';
import { Search, Globe, Send, BookOpen, GraduationCap, ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { VoiceSelector, useVoicePreference } from '@/components/shared/VoiceSelector';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  sources?: { title: string; url: string; excerpt?: string }[];
  usedRealSearch?: boolean;
}

const SUGGESTED_QUERIES = [
  "What is CEFR level B2?",
  "51Talk teaching methodology",
  "Cambridge English assessment levels",
  "How to improve speaking skills",
  "Tips for online English learning",
  "IELTS vs TOEFL differences"
];

export default function WebRater() {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { voiceId, setVoiceId } = useVoicePreference();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSearch = async (searchQuery?: string) => {
    const q = searchQuery || query;
    if (!q.trim()) return;

    const userMessage: Message = { role: 'user', content: q };
    setMessages(prev => [...prev, userMessage]);
    setQuery('');
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('web-rater-search', {
        body: { query: q }
      });

      if (error) throw error;

      if (data?.success) {
        const assistantMessage: Message = {
          role: 'assistant',
          content: data.result,
          sources: data.sources,
          usedRealSearch: data.usedRealSearch,
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        toast.error(data?.message || 'Search failed');
      }
    } catch (error: any) {
      console.error('Search error:', error);
      toast.error(error.message || 'Failed to search');
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error while searching. Please try again.'
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearch();
    }
  };

  return (
    <div className="space-y-6 h-[calc(100vh-10rem)]">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
          <Globe className="h-8 w-8 text-primary" />
          Web Rater
        </h1>
        <p className="text-muted-foreground">AI-powered research for English learning & 51Talk resources</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100%-5rem)]">
        {/* Main Chat Area */}
        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Research Assistant</CardTitle>
                <CardDescription>
                  Ask questions about English learning, CEFR levels, Cambridge assessments, and more
                </CardDescription>
              </div>
              <VoiceSelector value={voiceId} onChange={setVoiceId} compact />
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-12">
                  <Search className="h-16 w-16 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Start Your Research</h3>
                  <p className="text-muted-foreground text-center mb-6 max-w-md">
                    Ask questions about English learning, 51Talk platform, Cambridge courses, or CEFR levels
                  </p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {SUGGESTED_QUERIES.slice(0, 3).map((sq) => (
                      <Button
                        key={sq}
                        variant="outline"
                        size="sm"
                        onClick={() => handleSearch(sq)}
                      >
                        {sq}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((message, idx) => (
                    <div
                      key={idx}
                      className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-lg p-4 ${
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="whitespace-pre-wrap flex-1">{message.content}</p>
                          {message.role === 'assistant' && (
                            <TextToSpeechButton 
                              text={message.content} 
                              size="sm"
                              voiceId={voiceId}
                              className="flex-shrink-0 mt-0.5"
                            />
                          )}
                        </div>
                        {message.usedRealSearch && (
                          <div className="mt-2">
                            <Badge variant="outline" className="text-xs bg-success/10 text-success border-success/30">
                              <Sparkles className="h-3 w-3 mr-1" />
                              Real-time web search
                            </Badge>
                          </div>
                        )}
                        {message.sources && message.sources.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-border/50">
                            <p className="text-xs font-medium mb-2">Sources:</p>
                            <div className="space-y-2">
                              {message.sources.map((source, sidx) => (
                                <div key={sidx} className="text-xs">
                                  <a
                                    href={source.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1 hover:underline font-medium"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    {source.title}
                                  </a>
                                  {source.excerpt && (
                                    <p className="text-muted-foreground mt-1 line-clamp-2">
                                      {source.excerpt}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex justify-start">
                      <div className="bg-muted rounded-lg p-4">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            <div className="flex gap-2 mt-4 pt-4 border-t">
              <Input
                placeholder="Ask about English learning, CEFR, Cambridge..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={isLoading}
              />
              <Button onClick={() => handleSearch()} disabled={isLoading || !query.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Quick Topics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {SUGGESTED_QUERIES.map((sq) => (
                <Button
                  key={sq}
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-left h-auto py-2"
                  onClick={() => handleSearch(sq)}
                  disabled={isLoading}
                >
                  <Search className="h-3 w-3 mr-2 shrink-0" />
                  <span className="truncate">{sq}</span>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <GraduationCap className="h-4 w-4" />
                CEFR Levels
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <Badge variant="outline">A1-A2</Badge>
                  <span className="text-muted-foreground">Basic</span>
                </div>
                <div className="flex justify-between">
                  <Badge variant="outline">B1-B2</Badge>
                  <span className="text-muted-foreground">Independent</span>
                </div>
                <div className="flex justify-between">
                  <Badge variant="outline">C1-C2</Badge>
                  <span className="text-muted-foreground">Proficient</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Resources
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <a
                  href="https://www.51talk.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  51Talk Platform
                </a>
                <a
                  href="https://www.cambridgeenglish.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  Cambridge English
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

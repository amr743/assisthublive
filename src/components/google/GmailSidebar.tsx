import { useState, useEffect } from 'react';
import { useGoogleMail } from '@/hooks/useGoogleMail';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Mail, 
  Inbox, 
  Send, 
  Trash2, 
  RefreshCw, 
  Loader2,
  Plus,
  ArrowLeft,
  Star
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function GmailSidebar() {
  const { status } = useGoogleAuth();
  const { messages, loading, fetchMessages, sendEmail, markAsRead, trashMessage } = useGoogleMail();
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (status.connected && !status.expired) {
      fetchMessages();
    }
  }, [status.connected, status.expired, fetchMessages]);

  const handleSend = async () => {
    if (!composeTo || !composeSubject || !composeBody) return;
    
    try {
      setSending(true);
      await sendEmail(composeTo, composeSubject, composeBody);
      setComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
    } catch (error) {
      // Error handled in hook
    } finally {
      setSending(false);
    }
  };

  const getHeader = (message: any, name: string) => {
    return message?.payload?.headers?.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
  };

  const decodeBody = (message: any) => {
    try {
      const body = message?.payload?.body?.data || 
        message?.payload?.parts?.find((p: any) => p.mimeType === 'text/plain')?.body?.data ||
        message?.payload?.parts?.find((p: any) => p.mimeType === 'text/html')?.body?.data;
      
      if (body) {
        return atob(body.replace(/-/g, '+').replace(/_/g, '/'));
      }
      return message?.snippet || 'No content';
    } catch {
      return message?.snippet || 'No content';
    }
  };

  const isUnread = (message: any) => message?.labelIds?.includes('UNREAD');

  if (!status.connected) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center text-muted-foreground">
        <Mail className="h-12 w-12 mb-4 opacity-50" />
        <p>Connect your Google account to access Gmail</p>
      </div>
    );
  }

  if (status.expired) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center text-muted-foreground">
        <Mail className="h-12 w-12 mb-4 opacity-50" />
        <p>Your Google session has expired. Please refresh your token.</p>
      </div>
    );
  }

  if (selectedMessage) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-3 border-b flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setSelectedMessage(null)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span className="font-medium truncate flex-1">
            {getHeader(selectedMessage, 'Subject') || 'No Subject'}
          </span>
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => {
              trashMessage(selectedMessage.id);
              setSelectedMessage(null);
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
        <div className="p-4 border-b">
          <p className="text-sm text-muted-foreground">From: {getHeader(selectedMessage, 'From')}</p>
          <p className="text-sm text-muted-foreground">To: {getHeader(selectedMessage, 'To')}</p>
          <p className="text-sm text-muted-foreground">Date: {getHeader(selectedMessage, 'Date')}</p>
        </div>
        <ScrollArea className="flex-1 p-4">
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <pre className="whitespace-pre-wrap text-sm font-sans">
              {decodeBody(selectedMessage)}
            </pre>
          </div>
        </ScrollArea>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Inbox className="h-4 w-4" />
          <span className="font-medium">Inbox</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => fetchMessages()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon">
                <Plus className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Compose Email</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="To"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                />
                <Input
                  placeholder="Subject"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                />
                <Textarea
                  placeholder="Message"
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  rows={6}
                />
                <Button onClick={handleSend} disabled={sending} className="w-full">
                  {sending ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Sending...</>
                  ) : (
                    <><Send className="h-4 w-4 mr-2" /> Send</>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <ScrollArea className="flex-1">
        {loading && messages.length === 0 ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">
            <Mail className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No emails found</p>
          </div>
        ) : (
          <div className="divide-y">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`p-3 cursor-pointer hover:bg-muted/50 transition-colors ${
                  isUnread(message) ? 'bg-primary/5' : ''
                }`}
                onClick={() => {
                  setSelectedMessage(message);
                  if (isUnread(message)) {
                    markAsRead(message.id);
                  }
                }}
              >
                <div className="flex items-start gap-2">
                  {isUnread(message) && (
                    <Badge variant="default" className="h-2 w-2 p-0 rounded-full mt-2" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm truncate ${isUnread(message) ? 'font-semibold' : ''}`}>
                      {getHeader(message, 'From')?.split('<')[0]?.trim() || 'Unknown'}
                    </p>
                    <p className={`text-sm truncate ${isUnread(message) ? 'font-medium' : 'text-muted-foreground'}`}>
                      {getHeader(message, 'Subject') || 'No Subject'}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {message.snippet}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

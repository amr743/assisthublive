import { useState, useEffect } from 'react';
import { useOutlookMail } from '@/hooks/useOutlookMail';
import { useMicrosoftAuth } from '@/hooks/useMicrosoftAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MicrosoftAuthButton } from './MicrosoftAuthButton';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { 
  Mail, 
  Send, 
  ArrowLeft, 
  RefreshCw,
  Trash2,
  Pencil,
  Circle,
  Paperclip
} from 'lucide-react';
import { format } from 'date-fns';

export function OutlookSidebar() {
  const { status } = useMicrosoftAuth();
  const { 
    messages, 
    selectedMessage, 
    unreadCount,
    loading, 
    listMessages, 
    getMessage,
    sendEmail,
    markAsRead,
    deleteMessage,
    getUnreadCount,
    setSelectedMessage
  } = useOutlookMail();
  
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  useEffect(() => {
    if (status.connected && !status.expired) {
      listMessages();
      getUnreadCount();
    }
  }, [status.connected, status.expired, listMessages, getUnreadCount]);

  const handleSelectMessage = async (messageId: string, isRead: boolean) => {
    await getMessage(messageId);
    if (!isRead) {
      await markAsRead(messageId, true);
      getUnreadCount();
    }
  };

  const handleSendEmail = async () => {
    if (!composeTo || !composeSubject || !composeBody) return;
    const success = await sendEmail(composeTo, composeSubject, composeBody);
    if (success) {
      setComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
    }
  };

  const handleDelete = async (messageId: string) => {
    await deleteMessage(messageId);
    setSelectedMessage(null);
    getUnreadCount();
  };

  if (!status.connected || status.expired) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <Mail className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="font-semibold text-lg mb-2">Connect Outlook</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Connect your Microsoft 365 account to access your email.
        </p>
        <MicrosoftAuthButton />
      </div>
    );
  }

  if (selectedMessage) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-3 border-b">
          <Button variant="ghost" size="icon" onClick={() => setSelectedMessage(null)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex gap-1">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => handleDelete(selectedMessage.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <div className="p-3 border-b">
          <h3 className="font-semibold text-sm">{selectedMessage.subject}</h3>
          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
            <span className="font-medium">{selectedMessage.from?.emailAddress?.name}</span>
            <span>&lt;{selectedMessage.from?.emailAddress?.address}&gt;</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {format(new Date(selectedMessage.receivedDateTime), 'PPpp')}
          </p>
        </div>
        
        <ScrollArea className="flex-1 p-3">
          {selectedMessage.body ? (
            <div 
              className="text-sm prose prose-sm max-w-none"
              dangerouslySetInnerHTML={{ __html: selectedMessage.body.content }}
            />
          ) : (
            <p className="text-sm">{selectedMessage.bodyPreview}</p>
          )}
        </ScrollArea>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold">Outlook</h3>
          {unreadCount > 0 && (
            <Badge variant="destructive" className="text-xs">
              {unreadCount}
            </Badge>
          )}
        </div>
        <div className="flex gap-1">
          <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon">
                <Pencil className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>New Email</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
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
                  placeholder="Write your email..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  rows={10}
                />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setComposeOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSendEmail} disabled={!composeTo || !composeSubject || !composeBody}>
                    <Send className="h-4 w-4 mr-2" />
                    Send
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <Button variant="ghost" size="icon" onClick={() => listMessages()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {loading ? (
            Array(5).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No emails found
            </p>
          ) : (
            messages.map((msg) => (
              <div 
                key={msg.id}
                className={`p-3 rounded-lg cursor-pointer transition-colors hover:bg-accent ${
                  !msg.isRead ? 'bg-accent/50' : ''
                }`}
                onClick={() => handleSelectMessage(msg.id, msg.isRead)}
              >
                <div className="flex items-start gap-2">
                  {!msg.isRead && (
                    <Circle className="h-2 w-2 fill-primary text-primary mt-2 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm truncate ${!msg.isRead ? 'font-semibold' : ''}`}>
                        {msg.from?.emailAddress?.name || msg.from?.emailAddress?.address}
                      </span>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {format(new Date(msg.receivedDateTime), 'MMM d')}
                      </span>
                    </div>
                    <p className={`text-sm truncate ${!msg.isRead ? 'font-medium' : 'text-muted-foreground'}`}>
                      {msg.subject}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-1">
                      {msg.bodyPreview}
                    </p>
                    {msg.hasAttachments && (
                      <Paperclip className="h-3 w-3 text-muted-foreground mt-1" />
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useGoogleChat } from '@/hooks/useGoogleChat';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  MessageCircle, 
  RefreshCw, 
  Send, 
  ArrowLeft,
  Users,
  Loader2
} from 'lucide-react';

export function GoogleChatSidebar() {
  const { status } = useGoogleAuth();
  const { spaces, messages, loading, fetchSpaces, fetchMessages, sendMessage } = useGoogleChat();
  const [selectedSpace, setSelectedSpace] = useState<any>(null);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (status.connected && !status.expired) {
      fetchSpaces();
    }
  }, [status.connected, status.expired, fetchSpaces]);

  const handleSelectSpace = async (space: any) => {
    setSelectedSpace(space);
    await fetchMessages(space.name);
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !selectedSpace) return;
    
    try {
      setSending(true);
      await sendMessage(selectedSpace.name, newMessage);
      setNewMessage('');
    } catch (error) {
      // Error handled in hook
    } finally {
      setSending(false);
    }
  };

  const getSpaceDisplayName = (space: any) => {
    if (space.displayName) return space.displayName;
    if (space.spaceType === 'DIRECT_MESSAGE') return 'Direct Message';
    return space.name.split('/').pop() || 'Chat';
  };

  const getSpaceInitials = (space: any) => {
    const name = getSpaceDisplayName(space);
    return name.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);
  };

  if (!status.connected) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center text-muted-foreground">
        <MessageCircle className="h-12 w-12 mb-4 opacity-50" />
        <p>Connect your Google account to access Google Chat</p>
      </div>
    );
  }

  if (status.expired) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center text-muted-foreground">
        <MessageCircle className="h-12 w-12 mb-4 opacity-50" />
        <p>Your Google session has expired. Please refresh your token.</p>
      </div>
    );
  }

  // Message thread view
  if (selectedSpace) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-3 border-b flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setSelectedSpace(null)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Avatar className="h-8 w-8">
            <AvatarFallback className="text-xs">
              {getSpaceInitials(selectedSpace)}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium truncate flex-1">
            {getSpaceDisplayName(selectedSpace)}
          </span>
        </div>

        <ScrollArea className="flex-1 p-4">
          {loading && messages.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-2">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No messages yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message, index) => (
                <div key={message.name || index} className="flex gap-2">
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    <AvatarFallback className="text-xs">
                      {message.sender?.displayName?.[0]?.toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-medium">
                        {message.sender?.displayName || 'Unknown'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {message.createTime ? new Date(message.createTime).toLocaleTimeString() : ''}
                      </span>
                    </div>
                    <p className="text-sm break-words">{message.text}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="p-3 border-t">
          <div className="flex gap-2">
            <Input
              placeholder="Type a message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
              disabled={sending}
            />
            <Button onClick={handleSend} disabled={sending || !newMessage.trim()}>
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Space list view
  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4" />
          <span className="font-medium">Chats</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => fetchSpaces()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {loading && spaces.length === 0 ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : spaces.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">
            <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No chat spaces found</p>
          </div>
        ) : (
          <div className="divide-y">
            {spaces.map((space) => (
              <div
                key={space.name}
                className="p-3 cursor-pointer hover:bg-muted/50 transition-colors flex items-center gap-3"
                onClick={() => handleSelectSpace(space)}
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback>
                    {getSpaceInitials(space)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    {getSpaceDisplayName(space)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {space.spaceType === 'DIRECT_MESSAGE' ? 'Direct Message' : 'Space'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

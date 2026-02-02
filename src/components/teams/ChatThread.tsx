import { useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import { Send, ArrowLeft, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Chat, ChatMessage } from '@/hooks/useMicrosoftGraph';

interface ChatThreadProps {
  chat: Chat | null;
  messages: ChatMessage[];
  isLoading: boolean;
  isSending: boolean;
  currentUserId?: string;
  onBack: () => void;
  onSendMessage: (content: string) => Promise<void>;
}

export function ChatThread({
  chat,
  messages,
  isLoading,
  isSending,
  currentUserId,
  onBack,
  onSendMessage,
}: ChatThreadProps) {
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!newMessage.trim() || isSending) return;
    
    const content = newMessage.trim();
    setNewMessage('');
    await onSendMessage(content);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!chat) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-12 text-center">
        <User className="h-16 w-16 text-muted-foreground/30 mb-4" />
        <p className="text-lg font-medium text-muted-foreground">Select a chat</p>
        <p className="text-sm text-muted-foreground/70">Choose a conversation to start messaging</p>
      </div>
    );
  }

  const getChatTitle = () => {
    if (chat.topic) return chat.topic;
    if (chat.chatType === 'oneOnOne' && chat.members) {
      const otherMember = chat.members.find(m => m.userId !== currentUserId);
      return otherMember?.displayName || 'Chat';
    }
    return 'Group Chat';
  };

  // Reverse messages for display (API returns newest first)
  const displayMessages = [...messages].reverse();

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="md:hidden">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <User className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="font-semibold">{getChatTitle()}</h3>
          <p className="text-xs text-muted-foreground">
            {chat.members?.length || 0} members
          </p>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className={cn('flex', i % 2 === 0 ? 'justify-start' : 'justify-end')}>
                <div className="space-y-1 max-w-[70%]">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-16 w-48" />
                </div>
              </div>
            ))}
          </div>
        ) : displayMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <p>No messages yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayMessages.map((message) => {
              const isOwnMessage = message.from?.user?.id === currentUserId;
              const messageContent = message.body?.content || '';
              
              // Skip system messages
              if (message.messageType !== 'message') return null;

              return (
                <div
                  key={message.id}
                  className={cn('flex', isOwnMessage ? 'justify-end' : 'justify-start')}
                >
                  <div className={cn('max-w-[70%] space-y-1')}>
                    {!isOwnMessage && (
                      <p className="text-xs text-muted-foreground px-1">
                        {message.from?.user?.displayName || 'Unknown'}
                      </p>
                    )}
                    <div
                      className={cn(
                        'px-3 py-2 rounded-lg',
                        isOwnMessage
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      )}
                    >
                      {message.body?.contentType === 'html' ? (
                        <div 
                          className="text-sm [&_p]:m-0"
                          dangerouslySetInnerHTML={{ __html: messageContent }}
                        />
                      ) : (
                        <p className="text-sm whitespace-pre-wrap">{messageContent}</p>
                      )}
                    </div>
                    <p className={cn(
                      'text-[10px] text-muted-foreground px-1',
                      isOwnMessage && 'text-right'
                    )}>
                      {format(new Date(message.createdDateTime), 'h:mm a')}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            disabled={isSending}
            className="flex-1"
          />
          <Button 
            onClick={handleSend} 
            disabled={!newMessage.trim() || isSending}
            size="icon"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

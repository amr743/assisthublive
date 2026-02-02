import { format, isToday, isYesterday } from 'date-fns';
import { MessageSquare, Users, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { PresenceIndicator } from './PresenceIndicator';
import type { Chat, Presence } from '@/hooks/useMicrosoftGraph';

interface ChatListProps {
  chats: Chat[];
  selectedChatId: string | null;
  onSelectChat: (chat: Chat) => void;
  isLoading: boolean;
  presences?: Record<string, Presence>;
  currentUserId?: string;
}

function formatChatDate(dateString: string): string {
  const date = new Date(dateString);
  if (isToday(date)) {
    return format(date, 'h:mm a');
  }
  if (isYesterday(date)) {
    return 'Yesterday';
  }
  return format(date, 'MMM d');
}

function getChatDisplayName(chat: Chat, currentUserId?: string): string {
  if (chat.topic) return chat.topic;
  
  // For one-on-one chats, show the other person's name
  if (chat.chatType === 'oneOnOne' && chat.members) {
    const otherMember = chat.members.find(m => m.userId !== currentUserId);
    return otherMember?.displayName || 'Chat';
  }
  
  // For group chats without topic, list member names
  if (chat.members && chat.members.length > 0) {
    return chat.members
      .filter(m => m.userId !== currentUserId)
      .map(m => m.displayName)
      .slice(0, 3)
      .join(', ');
  }
  
  return 'Chat';
}

export function ChatList({ 
  chats, 
  selectedChatId, 
  onSelectChat, 
  isLoading,
  presences,
  currentUserId 
}: ChatListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2 p-2">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (chats.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-12 text-center">
        <MessageSquare className="h-12 w-12 text-muted-foreground/40 mb-4" />
        <p className="text-muted-foreground font-medium">No chats found</p>
        <p className="text-sm text-muted-foreground/70">Start a new conversation</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="divide-y divide-border">
        {chats.map((chat) => {
          const isGroup = chat.chatType !== 'oneOnOne';
          const otherMember = !isGroup && chat.members 
            ? chat.members.find(m => m.userId !== currentUserId) 
            : null;
          const presence = otherMember?.userId && presences 
            ? presences[otherMember.userId] 
            : undefined;

          return (
            <button
              key={chat.id}
              onClick={() => onSelectChat(chat)}
              className={cn(
                'w-full text-left p-3 hover:bg-accent/50 transition-colors focus:outline-none focus:bg-accent/50 flex items-center gap-3',
                selectedChatId === chat.id && 'bg-accent'
              )}
            >
              {/* Avatar/Icon */}
              <div className="relative flex-shrink-0">
                <div className={cn(
                  'h-10 w-10 rounded-full flex items-center justify-center',
                  isGroup ? 'bg-primary/10' : 'bg-secondary'
                )}>
                  {isGroup ? (
                    <Users className="h-5 w-5 text-primary" />
                  ) : (
                    <User className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                {!isGroup && presence && (
                  <div className="absolute -bottom-0.5 -right-0.5">
                    <PresenceIndicator availability={presence.availability} size="sm" />
                  </div>
                )}
              </div>

              {/* Chat info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm truncate">
                    {getChatDisplayName(chat, currentUserId)}
                  </span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatChatDate(chat.lastUpdatedDateTime)}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {isGroup 
                    ? `${chat.members?.length || 0} members`
                    : otherMember?.email || 'Direct message'
                  }
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
}

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Plus, Search } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { Conversation } from '@/pages/TeamChat';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  loading: boolean;
  currentUserId: string;
}

export function ChatConversationList({ conversations, selectedId, onSelect, onNewChat, loading, currentUserId }: Props) {
  const [search, setSearch] = useState('');

  const getDisplayName = (conv: Conversation) => {
    if (conv.is_group && conv.name) return conv.name;
    const others = conv.participants.filter(p => p.user_id !== currentUserId);
    return others.map(p => p.name).join(', ') || 'Chat';
  };

  const getInitials = (conv: Conversation) => {
    const name = getDisplayName(conv);
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  };

  const filtered = conversations.filter(c =>
    getDisplayName(c).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <div className="p-3 border-b border-border space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Chats</h2>
          <Button size="sm" onClick={onNewChat} className="gap-1">
            <Plus className="h-4 w-4" /> New
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-3 space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground text-sm">
            {conversations.length === 0 ? 'No conversations yet' : 'No results found'}
          </div>
        ) : (
          filtered.map(conv => (
            <button
              key={conv.id}
              onClick={() => onSelect(conv.id)}
              className={`w-full flex items-center gap-3 p-3 text-left hover:bg-accent/50 transition-colors ${
                selectedId === conv.id ? 'bg-accent' : ''
              }`}
            >
              <Avatar className="h-10 w-10 flex-shrink-0">
                <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">
                  {getInitials(conv)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm truncate">{getDisplayName(conv)}</span>
                  {conv.last_message && (
                    <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                      {formatDistanceToNow(new Date(conv.last_message.created_at), { addSuffix: false })}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="text-xs text-muted-foreground truncate">
                    {conv.last_message?.content || 'No messages yet'}
                  </span>
                  {conv.unread_count > 0 && (
                    <Badge variant="default" className="ml-2 h-5 min-w-[20px] flex items-center justify-center text-xs px-1.5 flex-shrink-0">
                      {conv.unread_count}
                    </Badge>
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </>
  );
}

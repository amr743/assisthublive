import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Search, X, MessageCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface UserOption {
  user_id: string;
  name: string;
  email: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId: string;
  onConversationCreated: (convId: string) => void;
}

export function NewChatDialog({ open, onOpenChange, currentUserId, onConversationCreated }: Props) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selected, setSelected] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) {
      setSearch('');
      setSelected([]);
      return;
    }
    fetchUsers();
  }, [open]);

  const fetchUsers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('user_id, name, email')
      .neq('user_id', currentUserId)
      .eq('is_active', true)
      .order('name');

    setUsers(data || []);
    setLoading(false);
  };

  const toggleUser = (user: UserOption) => {
    setSelected(prev =>
      prev.find(u => u.user_id === user.user_id)
        ? prev.filter(u => u.user_id !== user.user_id)
        : [...prev, user]
    );
  };

  const handleCreate = async () => {
    if (selected.length === 0) return;
    setCreating(true);

    try {
      // For 1-on-1, check if conversation already exists
      if (selected.length === 1) {
        const { data: existingParticipants } = await supabase
          .from('chat_participants')
          .select('conversation_id')
          .eq('user_id', currentUserId);

        if (existingParticipants?.length) {
          const convIds = existingParticipants.map(p => p.conversation_id);

          const { data: otherParticipants } = await supabase
            .from('chat_participants')
            .select('conversation_id')
            .in('conversation_id', convIds)
            .eq('user_id', selected[0].user_id);

          if (otherParticipants?.length) {
            // Check if it's a 1-on-1 (not group)
            for (const op of otherParticipants) {
              const { data: conv } = await supabase
                .from('chat_conversations')
                .select('id, is_group')
                .eq('id', op.conversation_id)
                .eq('is_group', false)
                .single();

              if (conv) {
                onConversationCreated(conv.id);
                setCreating(false);
                return;
              }
            }
          }
        }
      }

      // Create new conversation
      const isGroup = selected.length > 1;
      const { data: conv, error } = await supabase
        .from('chat_conversations')
        .insert({
          name: isGroup ? selected.map(u => u.name.split(' ')[0]).join(', ') : null,
          is_group: isGroup,
          created_by: currentUserId,
        })
        .select()
        .single();

      if (error) throw error;

      // Add participants (including self)
      const participants = [
        { conversation_id: conv.id, user_id: currentUserId },
        ...selected.map(u => ({ conversation_id: conv.id, user_id: u.user_id })),
      ];

      const { error: partError } = await supabase
        .from('chat_participants')
        .insert(participants);

      if (partError) throw partError;

      onConversationCreated(conv.id);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to create conversation', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Chat</DialogTitle>
          <DialogDescription>Select one or more team members to start a conversation.</DialogDescription>
        </DialogHeader>

        {selected.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selected.map(u => (
              <Badge key={u.user_id} variant="secondary" className="gap-1 pr-1">
                {u.name}
                <button onClick={() => toggleUser(u)} className="ml-0.5 hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="max-h-60 overflow-y-auto space-y-0.5">
          {loading ? (
            <p className="text-sm text-muted-foreground p-3 text-center">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground p-3 text-center">No users found</p>
          ) : (
            filtered.map(user => {
              const isSelected = selected.some(s => s.user_id === user.user_id);
              return (
                <button
                  key={user.user_id}
                  onClick={() => toggleUser(user)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-md text-left transition-colors ${
                    isSelected ? 'bg-primary/10' : 'hover:bg-accent/50'
                  }`}
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
                      {user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{user.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  {isSelected && (
                    <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                      <span className="text-primary-foreground text-xs">✓</span>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        <Button onClick={handleCreate} disabled={selected.length === 0 || creating} className="w-full gap-2">
          <MessageCircle className="h-4 w-4" />
          {creating ? 'Creating...' : `Start Chat${selected.length > 1 ? ` (${selected.length} people)` : ''}`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

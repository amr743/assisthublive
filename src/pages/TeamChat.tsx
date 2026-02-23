import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { ChatConversationList } from '@/components/chat/ChatConversationList';
import { ChatMessageView } from '@/components/chat/ChatMessageView';
import { NewChatDialog } from '@/components/chat/NewChatDialog';
import { MessageCircle } from 'lucide-react';

export interface Conversation {
  id: string;
  name: string | null;
  is_group: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  participants: { user_id: string; name: string; last_read_at: string }[];
  last_message?: { content: string; created_at: string; sender_id: string };
  unread_count: number;
}

const TeamChat = () => {
  const { profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [newChatOpen, setNewChatOpen] = useState(false);

  const fetchConversations = async () => {
    if (!profile?.user_id) return;

    // Get conversations user participates in
    const { data: participantData } = await supabase
      .from('chat_participants')
      .select('conversation_id, last_read_at')
      .eq('user_id', profile.user_id);

    if (!participantData?.length) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const convIds = participantData.map(p => p.conversation_id);
    const lastReadMap = Object.fromEntries(participantData.map(p => [p.conversation_id, p.last_read_at]));

    const { data: convData } = await supabase
      .from('chat_conversations')
      .select('*')
      .in('id', convIds);

    if (!convData) {
      setLoading(false);
      return;
    }

    // Get all participants for these conversations
    const { data: allParticipants } = await supabase
      .from('chat_participants')
      .select('conversation_id, user_id, last_read_at')
      .in('conversation_id', convIds);

    // Get profile names for participants
    const userIds = [...new Set(allParticipants?.map(p => p.user_id) || [])];
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('user_id, name')
      .in('user_id', userIds);

    const nameMap = Object.fromEntries(profilesData?.map(p => [p.user_id, p.name]) || []);

    // Get last message for each conversation
    const convList: Conversation[] = await Promise.all(
      convData.map(async (conv) => {
        const { data: lastMsg } = await supabase
          .from('chat_messages')
          .select('content, created_at, sender_id')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: false })
          .limit(1);

        const { count } = await supabase
          .from('chat_messages')
          .select('id', { count: 'exact', head: true })
          .eq('conversation_id', conv.id)
          .gt('created_at', lastReadMap[conv.id] || '1970-01-01');

        const participants = (allParticipants || [])
          .filter(p => p.conversation_id === conv.id)
          .map(p => ({ user_id: p.user_id, name: nameMap[p.user_id] || 'Unknown', last_read_at: p.last_read_at }));

        return {
          ...conv,
          participants,
          last_message: lastMsg?.[0] || undefined,
          unread_count: count || 0,
        };
      })
    );

    convList.sort((a, b) => {
      const aTime = a.last_message?.created_at || a.created_at;
      const bTime = b.last_message?.created_at || b.created_at;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });

    setConversations(convList);
    setLoading(false);
  };

  useEffect(() => {
    fetchConversations();
  }, [profile?.user_id]);

  // Realtime: refresh conversation list on new messages
  useEffect(() => {
    const channel = supabase
      .channel('chat-updates')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, () => {
        fetchConversations();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [profile?.user_id]);

  const handleConversationCreated = (convId: string) => {
    setNewChatOpen(false);
    fetchConversations();
    setSelectedConvId(convId);
  };

  const selectedConv = conversations.find(c => c.id === selectedConvId);

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
      {/* Left panel - Conversation list */}
      <div className="w-80 border-r border-border flex flex-col bg-muted/30">
        <ChatConversationList
          conversations={conversations}
          selectedId={selectedConvId}
          onSelect={setSelectedConvId}
          onNewChat={() => setNewChatOpen(true)}
          loading={loading}
          currentUserId={profile?.user_id || ''}
        />
      </div>

      {/* Right panel - Message view */}
      <div className="flex-1 flex flex-col">
        {selectedConv ? (
          <ChatMessageView
            conversation={selectedConv}
            currentUserId={profile?.user_id || ''}
            onMessageSent={fetchConversations}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageCircle className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">Select a conversation</p>
              <p className="text-sm">Choose from the list or start a new chat</p>
            </div>
          </div>
        )}
      </div>

      <NewChatDialog
        open={newChatOpen}
        onOpenChange={setNewChatOpen}
        currentUserId={profile?.user_id || ''}
        onConversationCreated={handleConversationCreated}
      />
    </div>
  );
};

export default TeamChat;

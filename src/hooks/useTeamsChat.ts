import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface TeamsChat {
  id: string;
  topic: string;
  chatType: string;
  members: Array<{ displayName: string; email: string }>;
  lastUpdatedDateTime: string;
}

interface TeamsMessage {
  id: string;
  body: { content: string };
  from: { user: { displayName: string } };
  createdDateTime: string;
}

interface Team {
  id: string;
  displayName: string;
  description: string;
}

interface Channel {
  id: string;
  displayName: string;
  description: string;
}

export function useTeamsChat() {
  const [chats, setChats] = useState<TeamsChat[]>([]);
  const [messages, setMessages] = useState<TeamsMessage[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const getAuthToken = async () => {
    const { data: session } = await supabase.auth.getSession();
    return session?.session?.access_token;
  };

  const listChats = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-teams-proxy?action=list-chats`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setChats(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to list chats:', error);
      toast({
        title: 'Failed to Load Chats',
        description: error instanceof Error ? error.message : 'Could not load Teams chats.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const getMessages = useCallback(async (chatId: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-teams-proxy?action=get-messages&chatId=${encodeURIComponent(chatId)}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setMessages(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to get messages:', error);
      toast({
        title: 'Failed to Load Messages',
        description: error instanceof Error ? error.message : 'Could not load chat messages.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const sendMessage = useCallback(async (chatId: string, content: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-teams-proxy?action=send-message`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ chatId, content }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Message Sent',
        description: 'Your message has been sent successfully.',
      });

      return data;
    } catch (error) {
      console.error('Failed to send message:', error);
      toast({
        title: 'Failed to Send Message',
        description: error instanceof Error ? error.message : 'Could not send message.',
        variant: 'destructive'
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const listTeams = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-teams-proxy?action=list-teams`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setTeams(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to list teams:', error);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const listChannels = useCallback(async (teamId: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-teams-proxy?action=list-channels&teamId=${encodeURIComponent(teamId)}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setChannels(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to list channels:', error);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const postToChannel = useCallback(async (teamId: string, channelId: string, content: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-teams-proxy?action=post-to-channel`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ teamId, channelId, content }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Posted to Channel',
        description: 'Your message has been posted to the channel.',
      });

      return data;
    } catch (error) {
      console.error('Failed to post to channel:', error);
      toast({
        title: 'Failed to Post',
        description: error instanceof Error ? error.message : 'Could not post to channel.',
        variant: 'destructive'
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  return {
    chats,
    messages,
    teams,
    channels,
    loading,
    listChats,
    getMessages,
    sendMessage,
    listTeams,
    listChannels,
    postToChannel
  };
}

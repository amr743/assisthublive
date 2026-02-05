import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface ChatSpace {
  name: string;
  displayName?: string;
  type?: string;
  spaceType?: string;
  singleUserBotDm?: boolean;
}

interface ChatMessage {
  name: string;
  sender?: {
    name: string;
    displayName?: string;
    type?: string;
  };
  createTime?: string;
  text?: string;
}

interface ChatMember {
  name: string;
  member?: {
    name: string;
    displayName?: string;
    type?: string;
  };
  role?: string;
}

export function useGoogleChat() {
  const [spaces, setSpaces] = useState<ChatSpace[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const getAuthHeaders = useCallback(async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session) {
      throw new Error('Not authenticated');
    }
    return {
      'Authorization': `Bearer ${session.session.access_token}`,
      'Content-Type': 'application/json',
    };
  }, []);

  const fetchSpaces = useCallback(async () => {
    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-chat-proxy?action=list-spaces`,
        { headers }
      );
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setSpaces(data.spaces || []);
      return data.spaces;
    } catch (error) {
      console.error('Failed to fetch spaces:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch chat spaces. Please try again.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, toast]);

  const fetchMessages = useCallback(async (spaceName: string) => {
    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-chat-proxy?action=get-messages&spaceName=${encodeURIComponent(spaceName)}`,
        { headers }
      );
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setMessages(data.messages || []);
      return data.messages;
    } catch (error) {
      console.error('Failed to fetch messages:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch messages. Please try again.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, toast]);

  const sendMessage = useCallback(async (spaceName: string, text: string) => {
    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-chat-proxy?action=send-message`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ spaceName, text })
        }
      );

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      // Add to local state
      setMessages(prev => [...prev, data]);

      return data;
    } catch (error) {
      console.error('Failed to send message:', error);
      toast({
        title: 'Error',
        description: 'Failed to send message. Please try again.',
        variant: 'destructive'
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, toast]);

  const fetchMembers = useCallback(async (spaceName: string) => {
    try {
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-chat-proxy?action=list-members&spaceName=${encodeURIComponent(spaceName)}`,
        { headers }
      );
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setMembers(data.memberships || []);
      return data.memberships;
    } catch (error) {
      console.error('Failed to fetch members:', error);
      return [];
    }
  }, [getAuthHeaders]);

  const getSpaceDetails = useCallback(async (spaceName: string) => {
    try {
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-chat-proxy?action=get-space&spaceName=${encodeURIComponent(spaceName)}`,
        { headers }
      );
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      return data;
    } catch (error) {
      console.error('Failed to get space details:', error);
      return null;
    }
  }, [getAuthHeaders]);

  return {
    spaces,
    messages,
    members,
    loading,
    fetchSpaces,
    fetchMessages,
    sendMessage,
    fetchMembers,
    getSpaceDetails
  };
}

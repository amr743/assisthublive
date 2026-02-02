import { useState, useCallback } from 'react';
import { useMicrosoftAuth } from '@/contexts/MicrosoftAuthContext';
import { supabase } from '@/integrations/supabase/client';

interface GraphResponse<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

interface EmailMessage {
  id: string;
  subject: string;
  bodyPreview: string;
  body?: { content: string; contentType: string };
  from: { emailAddress: { name: string; address: string } };
  toRecipients?: { emailAddress: { name: string; address: string } }[];
  ccRecipients?: { emailAddress: { name: string; address: string } }[];
  receivedDateTime: string;
  isRead: boolean;
  hasAttachments: boolean;
  importance: string;
}

interface MailFolder {
  id: string;
  displayName: string;
  unreadItemCount: number;
  totalItemCount: number;
}

interface Chat {
  id: string;
  topic: string | null;
  chatType: string;
  createdDateTime: string;
  lastUpdatedDateTime: string;
  members: Array<{
    id: string;
    displayName: string;
    email: string;
    userId?: string;
  }>;
}

interface ChatMessage {
  id: string;
  body: { content: string; contentType: string };
  from: { user: { displayName: string; id: string } } | null;
  createdDateTime: string;
  messageType: string;
}

interface Presence {
  id: string;
  availability: 'Available' | 'Busy' | 'DoNotDisturb' | 'Away' | 'Offline' | 'Unknown';
  activity: string;
}

interface UserInfo {
  id: string;
  displayName: string;
  mail: string;
  userPrincipalName: string;
  jobTitle?: string;
  department?: string;
}

export function useMicrosoftGraph() {
  const { getAccessToken, isAuthenticated } = useMicrosoftAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callGraphProxy = useCallback(async <T>(
    action: string,
    params?: Record<string, unknown>
  ): Promise<T | null> => {
    if (!isAuthenticated) {
      setError('Not authenticated with Microsoft');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const accessToken = await getAccessToken();
      if (!accessToken) {
        throw new Error('Could not get Microsoft access token');
      }

      const { data, error: invokeError } = await supabase.functions.invoke('microsoft-graph-proxy', {
        body: {
          action,
          accessToken,
          params,
        },
      });

      if (invokeError) {
        throw new Error(invokeError.message || 'Failed to call Graph API');
      }

      return data as T;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      console.error('[useMicrosoftGraph] Error:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [getAccessToken, isAuthenticated]);

  // ===== OUTLOOK METHODS =====
  
  const getMessages = useCallback(async (
    folder = 'inbox',
    options?: { top?: number; skip?: number; search?: string }
  ): Promise<GraphResponse<{ value: EmailMessage[] }>> => {
    const data = await callGraphProxy<{ value: EmailMessage[] }>('getMessages', {
      folder,
      ...options,
    });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const getMessage = useCallback(async (messageId: string): Promise<GraphResponse<EmailMessage>> => {
    const data = await callGraphProxy<EmailMessage>('getMessage', { messageId });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const sendMessage = useCallback(async (
    to: string | string[],
    subject: string,
    body: string,
    options?: { cc?: string | string[]; importance?: string }
  ): Promise<GraphResponse<{ success: boolean }>> => {
    const data = await callGraphProxy<{ success: boolean }>('sendMessage', {
      to,
      subject,
      body,
      ...options,
    });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const markAsRead = useCallback(async (
    messageId: string,
    isRead = true
  ): Promise<GraphResponse<EmailMessage>> => {
    const data = await callGraphProxy<EmailMessage>('markAsRead', { messageId, isRead });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const deleteMessage = useCallback(async (messageId: string): Promise<GraphResponse<{ success: boolean }>> => {
    const data = await callGraphProxy<{ success: boolean }>('deleteMessage', { messageId });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const getMailFolders = useCallback(async (): Promise<GraphResponse<{ value: MailFolder[] }>> => {
    const data = await callGraphProxy<{ value: MailFolder[] }>('getMailFolders');
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  // ===== TEAMS METHODS =====
  
  const getChats = useCallback(async (): Promise<GraphResponse<{ value: Chat[] }>> => {
    const data = await callGraphProxy<{ value: Chat[] }>('getChats');
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const getChatMessages = useCallback(async (
    chatId: string,
    top = 50
  ): Promise<GraphResponse<{ value: ChatMessage[] }>> => {
    const data = await callGraphProxy<{ value: ChatMessage[] }>('getChatMessages', { chatId, top });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const sendChatMessage = useCallback(async (
    chatId: string,
    content: string
  ): Promise<GraphResponse<ChatMessage>> => {
    const data = await callGraphProxy<ChatMessage>('sendChatMessage', { chatId, content });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const getPresence = useCallback(async (): Promise<GraphResponse<Presence>> => {
    const data = await callGraphProxy<Presence>('getPresence');
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const getTeamPresences = useCallback(async (
    userIds: string[]
  ): Promise<GraphResponse<{ value: Presence[] }>> => {
    const data = await callGraphProxy<{ value: Presence[] }>('getTeamPresences', { userIds });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const getUser = useCallback(async (): Promise<GraphResponse<UserInfo>> => {
    const data = await callGraphProxy<UserInfo>('getUser');
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  const searchUsers = useCallback(async (query: string): Promise<GraphResponse<{ value: UserInfo[] }>> => {
    const data = await callGraphProxy<{ value: UserInfo[] }>('searchUsers', { query });
    return { data, error, loading };
  }, [callGraphProxy, error, loading]);

  return {
    loading,
    error,
    // Outlook
    getMessages,
    getMessage,
    sendMessage,
    markAsRead,
    deleteMessage,
    getMailFolders,
    // Teams
    getChats,
    getChatMessages,
    sendChatMessage,
    getPresence,
    getTeamPresences,
    getUser,
    searchUsers,
  };
}

export type { EmailMessage, MailFolder, Chat, ChatMessage, Presence, UserInfo };

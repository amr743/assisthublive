import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface GmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  payload?: {
    headers?: Array<{ name: string; value: string }>;
    body?: { data?: string };
    parts?: Array<{ mimeType: string; body?: { data?: string } }>;
  };
  internalDate?: string;
}

interface GmailLabel {
  id: string;
  name: string;
  type: string;
}

export function useGoogleMail() {
  const [messages, setMessages] = useState<GmailMessage[]>([]);
  const [labels, setLabels] = useState<GmailLabel[]>([]);
  const [loading, setLoading] = useState(false);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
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

  const fetchMessages = useCallback(async (labelIds: string = 'INBOX', pageToken?: string) => {
    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      
      let url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-mail-proxy?action=list-messages&labelIds=${labelIds}`;
      if (pageToken) {
        url += `&pageToken=${pageToken}`;
      }

      const response = await fetch(url, { headers });
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      // Fetch full message details for each message
      const messageDetails = await Promise.all(
        (data.messages || []).slice(0, 20).map(async (msg: { id: string }) => {
          const detailResponse = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-mail-proxy?action=get-message&messageId=${msg.id}`,
            { headers }
          );
          return detailResponse.json();
        })
      );

      setMessages(messageDetails.filter(m => !m.error));
      setNextPageToken(data.nextPageToken || null);
      return messageDetails;
    } catch (error) {
      console.error('Failed to fetch messages:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch emails. Please try again.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, toast]);

  const fetchLabels = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-mail-proxy?action=list-labels`,
        { headers }
      );
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setLabels(data.labels || []);
      return data.labels;
    } catch (error) {
      console.error('Failed to fetch labels:', error);
      return [];
    }
  }, [getAuthHeaders]);

  const sendEmail = useCallback(async (to: string, subject: string, body: string) => {
    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-mail-proxy?action=send-message`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ to, subject, body })
        }
      );

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Email Sent',
        description: `Email sent to ${to}`,
      });

      return data;
    } catch (error) {
      console.error('Failed to send email:', error);
      toast({
        title: 'Error',
        description: 'Failed to send email. Please try again.',
        variant: 'destructive'
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, toast]);

  const markAsRead = useCallback(async (messageId: string) => {
    try {
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-mail-proxy?action=modify-message`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ 
            messageId, 
            removeLabelIds: ['UNREAD'] 
          })
        }
      );

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      // Update local state
      setMessages(prev => prev.map(m => 
        m.id === messageId 
          ? { ...m, labelIds: m.labelIds?.filter(l => l !== 'UNREAD') }
          : m
      ));

      return data;
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  }, [getAuthHeaders]);

  const trashMessage = useCallback(async (messageId: string) => {
    try {
      const headers = await getAuthHeaders();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-mail-proxy?action=trash-message`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ messageId })
        }
      );

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      // Remove from local state
      setMessages(prev => prev.filter(m => m.id !== messageId));

      toast({
        title: 'Email Deleted',
        description: 'Email moved to trash.',
      });

      return data;
    } catch (error) {
      console.error('Failed to trash message:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete email. Please try again.',
        variant: 'destructive'
      });
    }
  }, [getAuthHeaders, toast]);

  return {
    messages,
    labels,
    loading,
    nextPageToken,
    fetchMessages,
    fetchLabels,
    sendEmail,
    markAsRead,
    trashMessage
  };
}

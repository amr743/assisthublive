import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface EmailMessage {
  id: string;
  subject: string;
  from: { emailAddress: { name: string; address: string } };
  receivedDateTime: string;
  isRead: boolean;
  bodyPreview: string;
  hasAttachments: boolean;
  body?: { content: string; contentType: string };
}

interface MailFolder {
  id: string;
  displayName: string;
  totalItemCount: number;
  unreadItemCount: number;
}

export function useOutlookMail() {
  const [messages, setMessages] = useState<EmailMessage[]>([]);
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<EmailMessage | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const getAuthToken = async () => {
    const { data: session } = await supabase.auth.getSession();
    return session?.session?.access_token;
  };

  const listMessages = useCallback(async (folder: string = 'inbox', skip: number = 0) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=list-messages&folder=${folder}&skip=${skip}`,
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

      if (skip === 0) {
        setMessages(data.value || []);
      } else {
        setMessages(prev => [...prev, ...(data.value || [])]);
      }
      
      return data.value || [];
    } catch (error) {
      console.error('Failed to list messages:', error);
      toast({
        title: 'Failed to Load Emails',
        description: error instanceof Error ? error.message : 'Could not load emails.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const getMessage = useCallback(async (messageId: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=get-message&messageId=${encodeURIComponent(messageId)}`,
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

      setSelectedMessage(data);
      return data;
    } catch (error) {
      console.error('Failed to get message:', error);
      toast({
        title: 'Failed to Load Email',
        description: error instanceof Error ? error.message : 'Could not load email.',
        variant: 'destructive'
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const sendEmail = useCallback(async (
    to: string | string[],
    subject: string,
    body: string,
    cc?: string | string[],
    bodyType: string = 'HTML'
  ) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=send-email`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ to, subject, body, cc, bodyType }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Email Sent',
        description: 'Your email has been sent successfully.',
      });

      return true;
    } catch (error) {
      console.error('Failed to send email:', error);
      toast({
        title: 'Failed to Send Email',
        description: error instanceof Error ? error.message : 'Could not send email.',
        variant: 'destructive'
      });
      return false;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const markAsRead = useCallback(async (messageId: string, isRead: boolean = true) => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=mark-read`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ messageId, isRead }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      // Update local state
      setMessages(prev => prev.map(msg => 
        msg.id === messageId ? { ...msg, isRead } : msg
      ));

      return true;
    } catch (error) {
      console.error('Failed to mark message:', error);
      return false;
    }
  }, []);

  const deleteMessage = useCallback(async (messageId: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=delete-message`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ messageId }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Email Deleted',
        description: 'The email has been deleted.',
      });

      // Remove from local state
      setMessages(prev => prev.filter(msg => msg.id !== messageId));

      return true;
    } catch (error) {
      console.error('Failed to delete message:', error);
      toast({
        title: 'Failed to Delete',
        description: error instanceof Error ? error.message : 'Could not delete email.',
        variant: 'destructive'
      });
      return false;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const listFolders = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=list-folders`,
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

      setFolders(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to list folders:', error);
      return [];
    }
  }, []);

  const getUnreadCount = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) return 0;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-outlook-proxy?action=unread-count`,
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

      setUnreadCount(data.unreadCount || 0);
      return data.unreadCount || 0;
    } catch (error) {
      console.error('Failed to get unread count:', error);
      return 0;
    }
  }, []);

  return {
    messages,
    folders,
    selectedMessage,
    unreadCount,
    loading,
    listMessages,
    getMessage,
    sendEmail,
    markAsRead,
    deleteMessage,
    listFolders,
    getUnreadCount,
    setSelectedMessage
  };
}

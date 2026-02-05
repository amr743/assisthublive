import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface MicrosoftAuthStatus {
  connected: boolean;
  expired: boolean;
  scopes: string[];
}

export function useMicrosoftAuth() {
  const [status, setStatus] = useState<MicrosoftAuthStatus>({ connected: false, expired: false, scopes: [] });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const checkStatus = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke('ms-auth', {
        body: null,
        method: 'GET',
      });

      // Use query parameter approach
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) {
        setStatus({ connected: false, expired: false, scopes: [] });
        setLoading(false);
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-auth?action=check-status`,
        {
          headers: {
            'Authorization': `Bearer ${session.session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const result = await response.json();
      setStatus({
        connected: result.connected || false,
        expired: result.expired || false,
        scopes: result.scopes || []
      });
    } catch (error) {
      console.error('Failed to check Microsoft auth status:', error);
      setStatus({ connected: false, expired: false, scopes: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const initiateAuth = useCallback(async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-auth?action=get-auth-url`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const { authUrl, error } = await response.json();
      
      if (error) {
        throw new Error(error);
      }

      // Store current URL to redirect back after OAuth
      sessionStorage.setItem('microsoft_oauth_redirect', window.location.pathname);
      
      // Redirect to Microsoft OAuth
      window.location.href = authUrl;
    } catch (error) {
      console.error('Failed to initiate Microsoft auth:', error);
      toast({
        title: 'Connection Failed',
        description: 'Could not connect to Microsoft. Please try again.',
        variant: 'destructive'
      });
    }
  }, [toast]);

  const handleOAuthCallback = useCallback(async (code: string) => {
    try {
      setLoading(true);
      
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-auth?action=exchange-code`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ code }),
        }
      );

      const result = await response.json();
      
      if (result.error) {
        throw new Error(result.error);
      }

      toast({
        title: 'Microsoft Connected',
        description: 'Your Microsoft 365 account has been connected successfully.',
      });

      await checkStatus();
      
      // Redirect back to original page
      const redirectPath = sessionStorage.getItem('microsoft_oauth_redirect') || '/';
      sessionStorage.removeItem('microsoft_oauth_redirect');
      return redirectPath;
    } catch (error) {
      console.error('Failed to complete Microsoft auth:', error);
      toast({
        title: 'Connection Failed',
        description: 'Could not complete Microsoft connection. Please try again.',
        variant: 'destructive'
      });
      return '/';
    } finally {
      setLoading(false);
    }
  }, [checkStatus, toast]);

  const refreshToken = useCallback(async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) return false;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-auth?action=refresh-token`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const result = await response.json();
      
      if (result.error) {
        throw new Error(result.error);
      }

      await checkStatus();
      return true;
    } catch (error) {
      console.error('Failed to refresh Microsoft token:', error);
      return false;
    }
  }, [checkStatus]);

  const disconnect = useCallback(async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) return;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-auth?action=disconnect`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const result = await response.json();
      
      if (result.error) {
        throw new Error(result.error);
      }

      toast({
        title: 'Microsoft Disconnected',
        description: 'Your Microsoft 365 account has been disconnected.',
      });

      setStatus({ connected: false, expired: false, scopes: [] });
    } catch (error) {
      console.error('Failed to disconnect Microsoft:', error);
      toast({
        title: 'Disconnect Failed',
        description: 'Could not disconnect Microsoft account. Please try again.',
        variant: 'destructive'
      });
    }
  }, [toast]);

  return {
    status,
    loading,
    initiateAuth,
    handleOAuthCallback,
    refreshToken,
    disconnect,
    checkStatus
  };
}

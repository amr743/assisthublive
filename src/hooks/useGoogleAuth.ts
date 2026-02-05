import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface GoogleAuthStatus {
  connected: boolean;
  expired: boolean;
  scopes: string[];
}

export function useGoogleAuth() {
  const [status, setStatus] = useState<GoogleAuthStatus>({ connected: false, expired: false, scopes: [] });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const checkStatus = useCallback(async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) {
        setStatus({ connected: false, expired: false, scopes: [] });
        setLoading(false);
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-auth?action=check-status`,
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
      console.error('Failed to check Google auth status:', error);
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
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-auth?action=get-auth-url`,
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
      sessionStorage.setItem('google_oauth_redirect', window.location.pathname);
      
      // Redirect to Google OAuth
      window.location.href = authUrl;
    } catch (error) {
      console.error('Failed to initiate Google auth:', error);
      toast({
        title: 'Connection Failed',
        description: 'Could not connect to Google. Please try again.',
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
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-auth?action=exchange-code`,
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
        title: 'Google Connected',
        description: 'Your Google account has been connected successfully.',
      });

      await checkStatus();
      
      // Redirect back to original page
      const redirectPath = sessionStorage.getItem('google_oauth_redirect') || '/';
      sessionStorage.removeItem('google_oauth_redirect');
      return redirectPath;
    } catch (error) {
      console.error('Failed to complete Google auth:', error);
      toast({
        title: 'Connection Failed',
        description: 'Could not complete Google connection. Please try again.',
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
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-auth?action=refresh-token`,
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
      console.error('Failed to refresh Google token:', error);
      return false;
    }
  }, [checkStatus]);

  const disconnect = useCallback(async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) return;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-auth?action=disconnect`,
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
        title: 'Google Disconnected',
        description: 'Your Google account has been disconnected.',
      });

      setStatus({ connected: false, expired: false, scopes: [] });
    } catch (error) {
      console.error('Failed to disconnect Google:', error);
      toast({
        title: 'Disconnect Failed',
        description: 'Could not disconnect Google account. Please try again.',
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

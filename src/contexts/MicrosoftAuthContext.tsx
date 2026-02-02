import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { PublicClientApplication, AccountInfo, InteractionRequiredAuthError } from '@azure/msal-browser';

interface MicrosoftAuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  account: AccountInfo | null;
  signInWithMicrosoft: () => Promise<void>;
  signOutFromMicrosoft: () => Promise<void>;
  getAccessToken: (scopes?: string[]) => Promise<string | null>;
  error: string | null;
}

const MicrosoftAuthContext = createContext<MicrosoftAuthContextType | undefined>(undefined);

const MICROSOFT_CLIENT_ID = import.meta.env.VITE_MICROSOFT_CLIENT_ID || '';
const MICROSOFT_TENANT_ID = import.meta.env.VITE_MICROSOFT_TENANT_ID || 'common';

const msalConfig = {
  auth: {
    clientId: MICROSOFT_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}`,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage' as const,
    storeAuthStateInCookie: false,
  },
};

// Default scopes for Microsoft Graph API
const DEFAULT_SCOPES = [
  'User.Read',
  'Mail.Read',
  'Mail.Send',
  'Chat.Read',
  'Presence.Read',
];

let msalInstance: PublicClientApplication | null = null;

export function MicrosoftAuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize MSAL
  useEffect(() => {
    const initializeMsal = async () => {
      if (!MICROSOFT_CLIENT_ID) {
        console.warn('[MicrosoftAuth] No client ID configured');
        setIsLoading(false);
        return;
      }

      try {
        msalInstance = new PublicClientApplication(msalConfig);
        await msalInstance.initialize();
        
        // Handle redirect response
        const response = await msalInstance.handleRedirectPromise();
        if (response) {
          setAccount(response.account);
          setIsAuthenticated(true);
        } else {
          // Check for existing accounts
          const accounts = msalInstance.getAllAccounts();
          if (accounts.length > 0) {
            setAccount(accounts[0]);
            setIsAuthenticated(true);
          }
        }
        
        setIsInitialized(true);
      } catch (err) {
        console.error('[MicrosoftAuth] Initialization error:', err);
        setError('Failed to initialize Microsoft authentication');
      } finally {
        setIsLoading(false);
      }
    };

    initializeMsal();
  }, []);

  const signInWithMicrosoft = useCallback(async () => {
    if (!msalInstance || !isInitialized) {
      setError('Microsoft authentication not initialized');
      return;
    }

    try {
      setError(null);
      const response = await msalInstance.loginPopup({
        scopes: DEFAULT_SCOPES,
        prompt: 'select_account',
      });
      
      setAccount(response.account);
      setIsAuthenticated(true);
      console.log('[MicrosoftAuth] Sign in successful:', response.account.username);
    } catch (err: unknown) {
      console.error('[MicrosoftAuth] Sign in error:', err);
      if (err instanceof Error && err.message.includes('user_cancelled')) {
        setError('Sign in was cancelled');
      } else {
        setError('Failed to sign in with Microsoft');
      }
    }
  }, [isInitialized]);

  const signOutFromMicrosoft = useCallback(async () => {
    if (!msalInstance) return;

    try {
      await msalInstance.logoutPopup({
        account: account,
      });
      setAccount(null);
      setIsAuthenticated(false);
      console.log('[MicrosoftAuth] Sign out successful');
    } catch (err) {
      console.error('[MicrosoftAuth] Sign out error:', err);
      setError('Failed to sign out');
    }
  }, [account]);

  const getAccessToken = useCallback(async (scopes?: string[]): Promise<string | null> => {
    if (!msalInstance || !account) {
      console.warn('[MicrosoftAuth] Cannot get token - not authenticated');
      return null;
    }

    const tokenScopes = scopes || DEFAULT_SCOPES;

    try {
      // Try silent token acquisition first
      const response = await msalInstance.acquireTokenSilent({
        scopes: tokenScopes,
        account: account,
      });
      return response.accessToken;
    } catch (err) {
      // If silent acquisition fails, try interactive
      if (err instanceof InteractionRequiredAuthError) {
        try {
          const response = await msalInstance.acquireTokenPopup({
            scopes: tokenScopes,
          });
          return response.accessToken;
        } catch (popupErr) {
          console.error('[MicrosoftAuth] Interactive token acquisition failed:', popupErr);
          return null;
        }
      }
      console.error('[MicrosoftAuth] Token acquisition failed:', err);
      return null;
    }
  }, [account]);

  return (
    <MicrosoftAuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        account,
        signInWithMicrosoft,
        signOutFromMicrosoft,
        getAccessToken,
        error,
      }}
    >
      {children}
    </MicrosoftAuthContext.Provider>
  );
}

export function useMicrosoftAuth() {
  const context = useContext(MicrosoftAuthContext);
  if (context === undefined) {
    throw new Error('useMicrosoftAuth must be used within a MicrosoftAuthProvider');
  }
  return context;
}

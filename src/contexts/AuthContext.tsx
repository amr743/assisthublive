import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type AppRole = 
  | 'business_line_manager'
  | 'operation_manager'
  | 'team_leader'
  | 'agent'
  | 'coach'
  | 'senior_agent'
  | 'admin'
  | 'realtime_analyst'
  | 'reporting_team'
  | 'lnd_management'
  | 'trainer'
  | 'trainee'
  | 'quality';

interface Profile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  team_id: string | null;
  business_unit_id: string | null;
  crm_name: string | null;
  position: string | null;
  gmail_email: string | null;
  fiftyone_email: string | null;
  recovery_email: string | null;
  must_reset_password: boolean | null;
  quality_supervisor_id: string | null;
  trainer_id: string | null;
  small_team_id: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: AppRole;
  isLoading: boolean;
  isAuthenticated: boolean;
  profileError: string | null;
  permissionsVersion: number;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  getDefaultRoute: () => string;
}

// Role-based default routes mapping
const roleDefaultRoutes: Record<AppRole, string> = {
  admin: '/admin',
  realtime_analyst: '/metrics-dashboard',
  reporting_team: '/metrics-dashboard',
  business_line_manager: '/',
  operation_manager: '/',
  team_leader: '/',
  quality: '/',
  coach: '/',
  senior_agent: '/',
  agent: '/',
  trainee: '/',
  trainer: '/',
  lnd_management: '/',
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole>('agent');
  const [isLoading, setIsLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [permissionsVersion, setPermissionsVersion] = useState(0);

  const fetchUserProfile = async (userId: string, retryCount = 0) => {
    try {
      setProfileError(null);

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (profileError) {
        console.error('Profile fetch error:', profileError);
        throw new Error(`Profile fetch failed: ${profileError.message}`);
      }

      if (!profileData) {
        console.warn('No profile found for user:', userId);
        throw new Error('Profile not found. Please contact your administrator.');
      }

      setProfile(profileData);

      // Fetch user role
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

      if (roleError) {
        console.error('Role fetch error:', roleError);
      }

      if (roleData) {
        setRole(roleData.role as AppRole);
      } else {
        console.warn('No role found for user, defaulting to agent:', userId);
        setRole('agent');
      }
    } catch (error: any) {
      console.error('Error fetching user data:', error);
      
      // Retry once after 1 second for transient failures
      if (retryCount < 1) {
        console.log('Retrying profile fetch in 1s...');
        setTimeout(() => {
          fetchUserProfile(userId, retryCount + 1);
        }, 1000);
        return;
      }

      setProfileError(error.message || 'Failed to load user profile');
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Defer profile fetch to avoid deadlock
          setTimeout(() => {
            fetchUserProfile(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setRole('agent');
          setProfileError(null);
        }
        setIsLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Global realtime listener for action_permissions changes
  useEffect(() => {
    const channel = supabase
      .channel('global-permissions-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'action_permissions'
      }, () => {
        setPermissionsVersion(v => v + 1);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, name: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          name,
        },
      },
    });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setRole('agent');
    setProfileError(null);
  };

  const getDefaultRoute = (): string => {
    return roleDefaultRoutes[role] || '/';
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      profile,
      role,
      isLoading,
      isAuthenticated: !!session,
      profileError,
      permissionsVersion,
      signIn,
      signUp,
      signOut,
      getDefaultRoute,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

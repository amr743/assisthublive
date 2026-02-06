import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, Info, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import fiftyOneTalkLogo from '@/assets/51talk-logo.jpg';
import { z } from 'zod';
import { PasswordChangeDialog } from '@/components/auth/PasswordChangeDialog';

const loginSchema = z.object({
  identifier: z.string().min(1, 'Please enter your CRM Name or Email'),
  password: z.string().min(1, 'Password is required'),
});

export default function Auth() {
  const navigate = useNavigate();
  const { signIn, isAuthenticated, isLoading } = useAuth();

  // Redirect authenticated users to dashboard
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const [formLoading, setFormLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  
  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // First-login password change state
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [loggedInUserName, setLoggedInUserName] = useState<string | undefined>();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const validation = loginSchema.safeParse({
      identifier,
      password: loginPassword,
    });

    if (!validation.success) {
      const firstError = validation.error.errors[0];
      toast.error(firstError.message);
      return;
    }

    setFormLoading(true);

    try {
      let email = identifier;

      // Check if identifier is a CRM name (no @ symbol)
      if (!identifier.includes('@')) {
        // Look up the email using secure RPC function (bypasses RLS for login)
        const { data: profile, error: profileError } = await supabase
          .rpc('get_login_email_by_crm', { crm_name_input: identifier })
          .single();

        if (profileError || !profile) {
          toast.error('CRM Name not found. Please check your credentials.');
          setFormLoading(false);
          return;
        }

        email = profile.email;
      }

      const { error } = await signIn(email, loginPassword);
      
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          toast.error('Invalid credentials. Please check your CRM Name/Email and password.');
        } else {
          toast.error(error.message);
        }
        return;
      }

      // Check if user must reset password
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('must_reset_password, name')
          .eq('user_id', user.id)
          .single();

        if (profileData?.must_reset_password) {
          setLoggedInUserName(profileData.name);
          setShowPasswordChange(true);
          setFormLoading(false);
          return;
        }
      }

      toast.success('Login successful');
      navigate('/');
    } catch (error: any) {
      toast.error('An unexpected error occurred');
    } finally {
      setFormLoading(false);
    }
  };

  const handlePasswordChangeSuccess = () => {
    setShowPasswordChange(false);
    toast.success('Password changed! Redirecting...');
    navigate('/');
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const { error, redirected } = await lovable.auth.signInWithOAuth('google', {
        redirect_uri: window.location.origin,
      });

      if (redirected) {
        return;
      }

      if (error) {
        toast.error(error.message || 'Google sign-in failed');
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) {
        const { data: approved } = await supabase
          .from('approved_oauth_emails')
          .select('id')
          .eq('email', user.email.toLowerCase())
          .eq('is_active', true)
          .single();

        if (!approved) {
          await supabase.auth.signOut();
          toast.error('Your email is not authorized for access. Please contact your administrator.');
          return;
        }

        const { data: roleData } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .single();

        const role = roleData?.role;
        let defaultRoute = '/';
        if (role === 'admin') {
          defaultRoute = '/admin';
        } else if (role === 'realtime_analyst' || role === 'reporting_team') {
          defaultRoute = '/metrics-dashboard';
        }

        toast.success('Login successful');
        navigate(defaultRoute, { replace: true });
        return;
      }

      toast.success('Login successful');
      navigate('/');
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      toast.error('Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/20 via-background to-secondary/20 flex items-center justify-center p-4">
      {/* Password Change Dialog for First Login */}
      <PasswordChangeDialog
        open={showPasswordChange}
        onSuccess={handlePasswordChangeSuccess}
        userName={loggedInUserName}
      />

      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <img src={fiftyOneTalkLogo} alt="51Talk" className="h-16 object-contain" />
          </div>
          <div>
            <CardTitle className="text-2xl">51Talk AssistHub</CardTitle>
            <CardDescription>
              Sign in with your CRM Name or 51Talk email
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="identifier">CRM Name or Email</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="identifier"
                  type="text"
                  placeholder="e.g. EGLP-johndoe or johndoe@51talk.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="pl-10"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="login-password"
                  type="password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="pl-10"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={formLoading}>
              {formLoading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator className="w-full" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
          >
            {googleLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            )}
            {googleLoading ? 'Signing in...' : 'Sign in with Google'}
          </Button>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              <strong>CRM/Password login:</strong> Contact your Team Leader or Admin for credentials.
              <br />
              <strong>Google login:</strong> Requires admin pre-approval of your email address.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}

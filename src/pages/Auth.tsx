import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import collaborateLogo from '@/assets/logo.png';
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
      const trimmedIdentifier = identifier.trim();
      let email = trimmedIdentifier;

      // Check if identifier is a CRM name (no @ symbol)
      if (!trimmedIdentifier.includes('@')) {
        // Look up the email using secure RPC function (bypasses RLS for login)
        const { data: profile, error: profileError } = await supabase
          .rpc('get_login_email_by_crm', { crm_name_input: trimmedIdentifier })
          .maybeSingle();

        if (profileError) {
          console.error('CRM lookup error:', profileError);
          toast.error('Login service error. Please try again.');
          setFormLoading(false);
          return;
        }

        if (!profile) {
          toast.error('CRM Name not found or account is deactivated. Please contact your Team Leader.');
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

  return (
    <main className="min-h-screen bg-gradient-to-br from-primary/20 via-background to-secondary/20 flex items-center justify-center p-4">
      {/* Password Change Dialog for First Login */}
      <PasswordChangeDialog
        open={showPasswordChange}
        onSuccess={handlePasswordChangeSuccess}
        userName={loggedInUserName}
      />

      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <img src={collaborateLogo} alt="Collaborate Business" className="h-24 w-auto object-contain" />
          </div>
          <div>
            <CardTitle className="text-2xl">Collaborate Business</CardTitle>
            <CardDescription>
              Sign in with your CRM Name or @assisthub.live email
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
                  placeholder="e.g. EGLP-johndoe or johndoe@assisthub.live"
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

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Contact your Team Leader or Admin for your <strong>CRM Name</strong> and temporary password.
              Your credentials will be sent to your personal email once created.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </main>
  );
}

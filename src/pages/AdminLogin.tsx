import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Key, ArrowLeft, Shield, Mail, Lock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import fiftyOneTalkLogo from '@/assets/51talk-logo.jpg';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [adminKey, setAdminKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showManualLogin, setShowManualLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [linkedUserId, setLinkedUserId] = useState<string | null>(null);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!adminKey.trim()) {
      toast.error('Please enter the admin key');
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('admin-key-login', {
        body: { adminKey }
      });

      if (error) throw error;

      if (data?.success) {
        // Check if manual login is required (service role key unavailable)
        if (data.requiresManualLogin) {
          setLinkedUserId(data.linkedUserId);
          setShowManualLogin(true);
          toast.info('Admin key validated. Please enter your credentials.');
          return;
        }

        // Auto-login with temp credentials
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: data.email,
          password: data.tempToken
        });

        if (signInError) throw signInError;

        toast.success('Admin login successful');
        navigate('/');
      } else {
        toast.error(data?.message || 'Invalid admin key');
      }
    } catch (error: any) {
      console.error('Admin login error:', error);
      toast.error(error.message || 'Failed to authenticate');
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim() || !password.trim()) {
      toast.error('Please enter email and password');
      return;
    }

    setIsLoading(true);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (signInError) throw signInError;

      // Verify this is an admin user
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', data.user?.id)
        .single();

      if (roleData?.role !== 'admin') {
        await supabase.auth.signOut();
        toast.error('This account does not have admin access');
        return;
      }

      toast.success('Admin login successful');
      navigate('/');
    } catch (error: any) {
      console.error('Manual login error:', error);
      toast.error(error.message || 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/20 via-background to-secondary/20 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <img src={fiftyOneTalkLogo} alt="51Talk" className="h-16 object-contain" />
          </div>
          <div>
            <CardTitle className="text-2xl flex items-center justify-center gap-2">
              <Shield className="h-6 w-6 text-primary" />
              Admin Access
            </CardTitle>
            <CardDescription>
              {showManualLogin 
                ? 'Admin key validated. Enter your credentials to continue.'
                : 'Enter your admin key to access the system'}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {!showManualLogin ? (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="adminKey">Admin Key</Label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="adminKey"
                    type="password"
                    placeholder="Enter admin key"
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    className="pl-10"
                    autoComplete="off"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Validating...' : 'Validate Admin Key'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleManualLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="admin@51talk.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Signing in...' : 'Sign In to Admin Panel'}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setShowManualLogin(false);
                  setAdminKey('');
                  setEmail('');
                  setPassword('');
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Try Different Admin Key
              </Button>
            </form>
          )}

          <div className="mt-6 pt-6 border-t">
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => navigate('/auth')}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Regular Login
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

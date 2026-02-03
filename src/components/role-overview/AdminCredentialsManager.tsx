import { useState, useEffect } from 'react';
import { Crown, Key, Eye, EyeOff, Copy, RefreshCw, Phone, Mail, User, AlertTriangle, Check, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface AdminUser {
  user_id: string;
  name: string;
  email: string;
  crmName: string;
  phone: string;
}

interface GeneratedPassword {
  email: string;
  name: string;
  password: string;
}

export function AdminCredentialsManager() {
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState<GeneratedPassword | null>(null);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // Fetch admin users dynamically from database
  useEffect(() => {
    const fetchAdminUsers = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('user_id, name, email, crm_name, phone_number')
          .eq('position', 'System Administrator');

        if (error) throw error;

        const admins: AdminUser[] = (data || []).map(profile => ({
          user_id: profile.user_id,
          name: profile.name,
          email: profile.email,
          crmName: profile.crm_name || 'N/A',
          phone: profile.phone_number || 'N/A'
        }));

        setAdminUsers(admins);
      } catch (error) {
        console.error('Failed to fetch admin users:', error);
        toast.error('Failed to load admin users');
      } finally {
        setLoading(false);
      }
    };

    fetchAdminUsers();
  }, []);

  const handleGeneratePassword = async (admin: AdminUser) => {
    setGeneratingFor(admin.email);
    
    try {
      const { data, error } = await supabase.functions.invoke('generate-admin-password', {
        body: { targetEmail: admin.email }
      });

      if (error) throw error;

      if (data?.success && data?.temporaryPassword) {
        setGeneratedPassword({
          email: admin.email,
          name: admin.name,
          password: data.temporaryPassword
        });
        setShowPasswordDialog(true);
        toast.success('Temporary password generated successfully');
      } else {
        throw new Error(data?.message || 'Failed to generate password');
      }
    } catch (error: any) {
      console.error('Generate password error:', error);
      toast.error(error.message || 'Failed to generate temporary password');
    } finally {
      setGeneratingFor(null);
    }
  };

  const handleCopy = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      toast.success(`${type} copied to clipboard`);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error('Failed to copy to clipboard');
    }
  };

  const handleClosePasswordDialog = () => {
    setShowPasswordDialog(false);
    setGeneratedPassword(null);
  };

  const triggerSeedAdmins = async () => {
    try {
      toast.info('Initializing admin accounts...');
      
      const { data, error } = await supabase.functions.invoke('seed-admin-users');
      
      if (error) throw error;
      
      if (data?.success) {
        toast.success('Admin accounts initialized successfully');
        // Refresh admin users list
        setLoading(true);
        const { data: refreshedData } = await supabase
          .from('profiles')
          .select('user_id, name, email, crm_name, phone_number')
          .eq('position', 'System Administrator');
        
        if (refreshedData) {
          setAdminUsers(refreshedData.map(profile => ({
            user_id: profile.user_id,
            name: profile.name,
            email: profile.email,
            crmName: profile.crm_name || 'N/A',
            phone: profile.phone_number || 'N/A'
          })));
        }
        setLoading(false);
        
        // Show admin keys from response (only visible once)
        if (data.results && data.results.length > 0) {
          console.log('Admin seeding results (SAVE THESE KEYS!):', data.results);
          data.results.forEach((result: any) => {
            if (result.adminKey) {
              toast.info(`Admin key for ${result.email}: ${result.adminKey}`, { duration: 30000 });
            }
          });
        }
      } else {
        throw new Error(data?.message || 'Failed to initialize admin accounts');
      }
    } catch (error: any) {
      console.error('Seed admins error:', error);
      toast.error(error.message || 'Failed to initialize admin accounts');
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Crown className="h-6 w-6 text-yellow-500" />
          <h2 className="text-2xl font-bold">Admin Credentials Management</h2>
        </div>
        <Button variant="outline" onClick={triggerSeedAdmins}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Re-initialize Admin Accounts
        </Button>
      </div>

      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Security Notice</AlertTitle>
        <AlertDescription>
          Admin keys are generated only once during initialization and cannot be retrieved afterward. 
          If you need new admin keys, use "Re-initialize Admin Accounts" and save the keys immediately 
          when displayed. Admins log in at /admin-login using their unique key.
        </AlertDescription>
      </Alert>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">Loading admin users...</span>
        </div>
      ) : adminUsers.length === 0 ? (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>No Admin Users Found</AlertTitle>
          <AlertDescription>
            Click "Re-initialize Admin Accounts" to create the default admin accounts. 
            Make sure to save the admin keys that will be displayed.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {adminUsers.map((admin) => (
            <Card key={admin.user_id} className="border-2 border-primary/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    {admin.name}
                  </CardTitle>
                  <Badge variant="destructive">Admin</Badge>
                </div>
                <CardDescription>System Administrator</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Email:</span>
                    <span>{admin.email}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleCopy(admin.email, `Email-${admin.user_id}`)}
                    >
                      {copied === `Email-${admin.user_id}` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">CRM:</span>
                    <span>{admin.crmName}</span>
                  </div>

                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Phone:</span>
                    <span>{admin.phone}</span>
                  </div>

                  <div className="flex items-center gap-2 text-sm">
                    <Key className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Admin Key:</span>
                    <code className="bg-muted px-2 py-1 rounded text-xs text-muted-foreground">
                      (stored securely - not retrievable)
                    </code>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    onClick={() => handleGeneratePassword(admin)}
                    disabled={generatingFor === admin.email}
                    className="flex-1"
                  >
                    {generatingFor === admin.email ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Key className="mr-2 h-4 w-4" />
                        Generate Temp Password
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Password Display Dialog */}
      <Dialog open={showPasswordDialog} onOpenChange={handleClosePasswordDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="h-5 w-5 text-primary" />
              Temporary Password Generated
            </DialogTitle>
            <DialogDescription>
              This password is shown only once. Make sure to copy it now.
            </DialogDescription>
          </DialogHeader>

          {generatedPassword && (
            <div className="space-y-4">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Important!</AlertTitle>
                <AlertDescription>
                  Copy this password now. It will not be shown again after closing this dialog.
                </AlertDescription>
              </Alert>

              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium">Admin Name</label>
                  <p className="text-sm text-muted-foreground">{generatedPassword.name}</p>
                </div>

                <div>
                  <label className="text-sm font-medium">Email</label>
                  <p className="text-sm text-muted-foreground">{generatedPassword.email}</p>
                </div>

                <div>
                  <label className="text-sm font-medium">Temporary Password</label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 bg-muted px-3 py-2 rounded font-mono text-sm break-all">
                      {generatedPassword.password}
                    </code>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleCopy(generatedPassword.password, 'Password')}
                    >
                      {copied === 'Password' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="bg-muted/50 p-3 rounded text-sm space-y-1">
                <p className="font-medium">Login Instructions:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li>Go to /admin-login</li>
                  <li>Enter your admin key (provided during initialization)</li>
                  <li>Complete auto-login or enter credentials if prompted</li>
                  <li>Verify via OTP sent to @51talk.com email</li>
                  <li>Set a new permanent password</li>
                </ol>
              </div>

              <Button onClick={handleClosePasswordDialog} className="w-full">
                I've Copied the Password
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

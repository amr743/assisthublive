import { useState, useEffect } from 'react';
import { Search, RefreshCw, Key, Check, Copy, User, Mail, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface UserProfile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  crm_name: string | null;
  gmail_email: string | null;
  position: string | null;
  is_active: boolean;
  role?: string;
}

interface ResetResult {
  crmName: string;
  systemEmail: string;
  temporaryPassword: string;
  loginUrl: string;
}

export function PasswordResetPanel() {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetResult, setResetResult] = useState<ResetResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredUsers(users);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredUsers(
        users.filter(
          (u) =>
            u.name.toLowerCase().includes(query) ||
            u.email.toLowerCase().includes(query) ||
            (u.crm_name && u.crm_name.toLowerCase().includes(query))
        )
      );
    }
  }, [searchQuery, users]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const [profilesRes, rolesRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, user_id, name, email, crm_name, gmail_email, position, is_active')
          .order('name'),
        supabase.from('user_roles').select('user_id, role'),
      ]);

      if (profilesRes.error) throw profilesRes.error;

      const roleMap = new Map<string, string>();
      if (rolesRes.data) {
        rolesRes.data.forEach((r) => roleMap.set(r.user_id, r.role));
      }

      const usersWithRoles = (profilesRes.data || []).map((u) => ({
        ...u,
        role: roleMap.get(u.user_id) || 'agent',
      }));

      setUsers(usersWithRoles);
      setFilteredUsers(usersWithRoles);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to load users');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!selectedUser) return;

    setIsResetting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        toast.error('Session expired. Please log in again.');
        return;
      }

      // Use the same edge function - it will reset password for existing users
      const { data, error } = await supabase.functions.invoke('create-user-credentials', {
        body: {
          employeeName: selectedUser.name,
          crmName: selectedUser.crm_name || selectedUser.email.split('@')[0],
          role: selectedUser.role || 'agent',
          gmail: selectedUser.gmail_email || null,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        let errorMessage = error.message || 'Failed to reset password';
        try {
          if (error.context?.body) {
            const body = JSON.parse(error.context.body);
            errorMessage = body.message || errorMessage;
          }
        } catch {
          // Ignore
        }
        toast.error(errorMessage);
        return;
      }

      if (data?.success) {
        setResetResult({
          crmName: data.crmName,
          systemEmail: data.systemEmail,
          temporaryPassword: data.temporaryPassword,
          loginUrl: data.loginUrl,
        });
        toast.success('Password reset successfully!');
      } else {
        toast.error(data?.message || 'Failed to reset password');
      }
    } catch (error: any) {
      console.error('Error resetting password:', error);
      toast.error(error.message || 'Failed to reset password');
    } finally {
      setIsResetting(false);
      setShowConfirmDialog(false);
    }
  };

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success(`${field} copied!`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const formatRole = (role: string) =>
    role
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5" />
          Password Reset
        </CardTitle>
        <CardDescription>
          Search for a user and generate a new temporary password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or CRM name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Users Table */}
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No users found</div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>CRM Name</TableHead>
                  <TableHead>System Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.slice(0, 10).map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {user.crm_name || '-'}
                      </code>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {user.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{formatRole(user.role || 'agent')}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.is_active ? 'default' : 'destructive'}>
                        {user.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedUser(user);
                          setShowConfirmDialog(true);
                          setResetResult(null);
                        }}
                        disabled={!user.is_active}
                      >
                        <Key className="h-4 w-4 mr-1" />
                        Reset
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {filteredUsers.length > 10 && (
          <p className="text-sm text-muted-foreground text-center">
            Showing 10 of {filteredUsers.length} users. Refine your search to see more.
          </p>
        )}

        {/* Confirmation Dialog */}
        <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-warning" />
                Reset Password
              </DialogTitle>
              <DialogDescription>
                This will generate a new temporary password for the user.
              </DialogDescription>
            </DialogHeader>

            {selectedUser && !resetResult && (
              <div className="space-y-4">
                <div className="bg-muted rounded-lg p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{selectedUser.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{selectedUser.email}</span>
                  </div>
                  {selectedUser.crm_name && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">CRM:</span>
                      <code className="bg-background px-1 rounded">{selectedUser.crm_name}</code>
                    </div>
                  )}
                </div>

                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    The user's current password will be invalidated. They will need to use the new
                    temporary password to log in.
                  </AlertDescription>
                </Alert>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleResetPassword} disabled={isResetting}>
                    {isResetting ? 'Resetting...' : 'Reset Password'}
                  </Button>
                </DialogFooter>
              </div>
            )}

            {resetResult && (
              <div className="space-y-4">
                <Alert className="bg-green-500/10 border-green-500/30">
                  <Check className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-600">
                    Password reset successfully!
                  </AlertDescription>
                </Alert>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-muted-foreground">System Email</Label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-muted px-2 py-1 rounded text-sm">
                        {resetResult.systemEmail}
                      </code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(resetResult.systemEmail, 'Email')}
                      >
                        {copiedField === 'Email' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-muted-foreground">Temporary Password</Label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-destructive/10 text-destructive px-2 py-1 rounded text-sm font-bold">
                        {resetResult.temporaryPassword}
                      </code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(resetResult.temporaryPassword, 'Password')}
                      >
                        {copiedField === 'Password' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>

                <Button
                  className="w-full"
                  onClick={() => {
                    const creds = `Password Reset Credentials
Login: ${resetResult.loginUrl}
Email: ${resetResult.systemEmail}
CRM: ${resetResult.crmName}
Password: ${resetResult.temporaryPassword}`;
                    handleCopy(creds, 'All');
                  }}
                >
                  <Key className="mr-2 h-4 w-4" />
                  Copy All Credentials
                </Button>

                <Button variant="outline" className="w-full" onClick={() => {
                  setShowConfirmDialog(false);
                  setResetResult(null);
                  setSelectedUser(null);
                }}>
                  Done
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

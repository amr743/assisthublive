import { useState, useEffect } from 'react';
import { Search, ShieldOff, ShieldCheck, AlertTriangle, User, Mail, Check } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useActionAccess, ActionCodes } from '@/hooks/useActionAccess';

interface UserProfile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  crm_name: string | null;
  position: string | null;
  is_active: boolean;
  role?: string;
}

export function AccessControlPanel() {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [actionType, setActionType] = useState<'revoke' | 'reactivate' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const { canDo, isDangerous, requiresConfirmation } = useActionAccess([
    ActionCodes.CREDENTIALS_REVOKE,
    ActionCodes.CREDENTIALS_REACTIVATE,
  ]);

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
          .select('id, user_id, name, email, crm_name, position, is_active')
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

  const handleAccessAction = async () => {
    if (!selectedUser || !actionType) return;

    setIsProcessing(true);
    try {
      const newStatus = actionType === 'revoke' ? false : true;

      const { error } = await supabase
        .from('profiles')
        .update({ is_active: newStatus })
        .eq('user_id', selectedUser.user_id);

      if (error) throw error;

      // Log the action
      await supabase.from('credential_logs').insert({
        user_id: selectedUser.user_id,
        action_type: actionType,
        performed_by: (await supabase.auth.getUser()).data.user?.id,
        target_email: selectedUser.email,
        target_crm_name: selectedUser.crm_name,
        target_role: selectedUser.role,
        details: { reason: actionType === 'revoke' ? 'Admin revoked access' : 'Admin reactivated access' },
      });

      toast.success(
        actionType === 'revoke'
          ? `Access revoked for ${selectedUser.name}`
          : `Access restored for ${selectedUser.name}`
      );

      // Update local state
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === selectedUser.user_id ? { ...u, is_active: newStatus } : u
        )
      );

      setSelectedUser(null);
      setActionType(null);
    } catch (error: any) {
      console.error('Error updating access:', error);
      toast.error(error.message || 'Failed to update access');
    } finally {
      setIsProcessing(false);
    }
  };

  const formatRole = (role: string) =>
    role
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

  const activeUsers = filteredUsers.filter((u) => u.is_active);
  const inactiveUsers = filteredUsers.filter((u) => !u.is_active);

  return (
    <div className="space-y-6">
      {/* Search */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldOff className="h-5 w-5" />
            Access Control
          </CardTitle>
          <CardDescription>
            Revoke or restore user access to the system.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or CRM name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Active Users */}
      {canDo(ActionCodes.CREDENTIALS_REVOKE) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-green-500" />
              Active Users ({activeUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : activeUsers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No active users found</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>CRM Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeUsers.slice(0, 10).map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                          {user.crm_name || '-'}
                        </code>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{formatRole(user.role || 'agent')}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setSelectedUser(user);
                            setActionType('revoke');
                          }}
                        >
                          <ShieldOff className="h-4 w-4 mr-1" />
                          Revoke
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Inactive Users */}
      {canDo(ActionCodes.CREDENTIALS_REACTIVATE) && inactiveUsers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldOff className="h-5 w-5 text-destructive" />
              Inactive Users ({inactiveUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>CRM Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inactiveUsers.map((user) => (
                  <TableRow key={user.id} className="opacity-70">
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {user.crm_name || '-'}
                      </code>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{formatRole(user.role || 'agent')}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedUser(user);
                          setActionType('reactivate');
                        }}
                      >
                        <ShieldCheck className="h-4 w-4 mr-1" />
                        Reactivate
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Revoke Confirmation (Dangerous Action) */}
      <AlertDialog
        open={actionType === 'revoke' && !!selectedUser}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedUser(null);
            setActionType(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Revoke User Access
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately revoke access for <strong>{selectedUser?.name}</strong>.
              They will be logged out and unable to access the system.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {selectedUser && (
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{selectedUser.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{selectedUser.email}</span>
              </div>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleAccessAction}
              disabled={isProcessing}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isProcessing ? 'Revoking...' : 'Revoke Access'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reactivate Confirmation */}
      <Dialog
        open={actionType === 'reactivate' && !!selectedUser}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedUser(null);
            setActionType(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-green-500" />
              Reactivate User
            </DialogTitle>
            <DialogDescription>
              This will restore access for <strong>{selectedUser?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {selectedUser && (
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{selectedUser.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{selectedUser.email}</span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setSelectedUser(null);
              setActionType(null);
            }}>
              Cancel
            </Button>
            <Button onClick={handleAccessAction} disabled={isProcessing}>
              {isProcessing ? 'Reactivating...' : 'Reactivate User'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

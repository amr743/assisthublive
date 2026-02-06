import { useState, useEffect } from 'react';
import { Search, Edit, Save, X, Trash2, ShieldAlert, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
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
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AppRole } from '@/contexts/AuthContext';
import { useActionAccess, ActionCodes } from '@/hooks/useActionAccess';

interface UserProfile {
   id: string;
   user_id: string;
   name: string;
   email: string;
   crm_name: string | null;
   position: string | null;
   team_id: string | null;
   business_unit_id: string | null;
   gmail_email: string | null;
   fiftyone_email: string | null;
   recovery_email: string | null;
   phone_number: string | null;
   is_active: boolean;
   role?: AppRole;
 }
 
 interface Team {
   id: string;
   name: string;
 }
 
 interface BusinessUnit {
   id: string;
   name: string;
 }
 
 const ALL_ROLES: AppRole[] = [
   'admin',
   'business_line_manager',
   'operation_manager',
   'team_leader',
   'quality',
   'coach',
   'senior_agent',
   'agent',
   'trainee',
   'trainer',
   'lnd_management',
   'realtime_analyst',
   'reporting_team',
 ];
 
 const roleColors: Record<string, string> = {
   admin: 'bg-destructive text-destructive-foreground',
   business_line_manager: 'bg-purple-600 text-white',
   operation_manager: 'bg-blue-600 text-white',
   team_leader: 'bg-cyan-600 text-white',
   quality: 'bg-pink-600 text-white',
   coach: 'bg-teal-600 text-white',
   senior_agent: 'bg-slate-600 text-white',
   agent: 'bg-muted text-muted-foreground',
   trainee: 'bg-amber-500 text-black',
   trainer: 'bg-yellow-600 text-black',
   lnd_management: 'bg-orange-600 text-white',
   realtime_analyst: 'bg-green-600 text-white',
   reporting_team: 'bg-indigo-600 text-white',
 };
 
export function UserProfileEditor() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [businessUnits, setBusinessUnits] = useState<BusinessUnit[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isConfirmRoleChangeOpen, setIsConfirmRoleChangeOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [editForm, setEditForm] = useState<Partial<UserProfile>>({});
  const [editRole, setEditRole] = useState<AppRole>('agent');

  // Action permissions
  const { canDo, requiresConfirmation, isDangerous, loading: permissionsLoading } = useActionAccess([
    ActionCodes.USER_VIEW,
    ActionCodes.USER_UPDATE_PROFILE,
    ActionCodes.USER_UPDATE_ROLE,
    ActionCodes.USER_DEACTIVATE,
    ActionCodes.USER_DELETE,
  ]);
 
   useEffect(() => {
     fetchData();
   }, []);
 
   const fetchData = async () => {
     setIsLoading(true);
     try {
       const [profilesRes, rolesRes, teamsRes, businessUnitsRes] = await Promise.all([
         supabase.from('profiles').select('*').order('name'),
         supabase.from('user_roles').select('user_id, role'),
         supabase.from('teams').select('id, name').order('name'),
         supabase.from('business_units').select('id, name').order('name'),
       ]);
 
       if (profilesRes.data && rolesRes.data) {
         const roleMap = new Map<string, AppRole>();
         rolesRes.data.forEach((r: { user_id: string; role: string }) => {
           roleMap.set(r.user_id, r.role as AppRole);
         });
 
         const usersWithRoles = profilesRes.data.map(profile => ({
           ...profile,
           role: roleMap.get(profile.user_id) || 'agent',
         }));
         setUsers(usersWithRoles);
       }
 
       if (teamsRes.data) setTeams(teamsRes.data);
       if (businessUnitsRes.data) setBusinessUnits(businessUnitsRes.data);
     } catch (error) {
       console.error('Error fetching data:', error);
       toast.error('Failed to load users');
     } finally {
       setIsLoading(false);
     }
   };
 
   const handleEditUser = (user: UserProfile) => {
     setSelectedUser(user);
     setEditForm({
       name: user.name,
       crm_name: user.crm_name,
       position: user.position,
       team_id: user.team_id,
       business_unit_id: user.business_unit_id,
       gmail_email: user.gmail_email,
       fiftyone_email: user.fiftyone_email,
       recovery_email: user.recovery_email,
       phone_number: user.phone_number,
       is_active: user.is_active,
     });
     setEditRole(user.role || 'agent');
     setIsEditDialogOpen(true);
   };
 
  const handleSaveUser = async () => {
    if (!selectedUser) return;

    // Check if role is changing and requires confirmation
    const roleIsChanging = editRole !== selectedUser.role;
    if (roleIsChanging && requiresConfirmation(ActionCodes.USER_UPDATE_ROLE) && !isConfirmRoleChangeOpen) {
      setIsConfirmRoleChangeOpen(true);
      return;
    }

    // Check permissions
    if (!canDo(ActionCodes.USER_UPDATE_PROFILE)) {
      toast.error('You do not have permission to update user profiles');
      return;
    }

    if (roleIsChanging && !canDo(ActionCodes.USER_UPDATE_ROLE)) {
      toast.error('You do not have permission to change user roles');
      return;
    }

    setIsLoading(true);
    try {
      // Update profile
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          name: editForm.name,
          crm_name: editForm.crm_name,
          position: editForm.position,
          team_id: editForm.team_id || null,
          business_unit_id: editForm.business_unit_id || null,
          gmail_email: editForm.gmail_email,
          fiftyone_email: editForm.fiftyone_email,
          recovery_email: editForm.recovery_email,
          phone_number: editForm.phone_number,
          is_active: editForm.is_active,
        })
        .eq('user_id', selectedUser.user_id);

      if (profileError) throw profileError;

      // Update role if changed and user has permission
      if (roleIsChanging) {
        const { error: roleError } = await supabase
          .from('user_roles')
          .update({ role: editRole })
          .eq('user_id', selectedUser.user_id);

        if (roleError) throw roleError;
      }

      // Log to audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: roleIsChanging ? 'update_user_role' : 'update_user_profile',
          target_type: 'user',
          target_id: selectedUser.user_id,
          target_details: {
            user_name: editForm.name,
            user_crm: editForm.crm_name,
            old_role: selectedUser.role,
            new_role: editRole,
            changes: {
              role_changed: roleIsChanging,
              team_changed: editForm.team_id !== selectedUser.team_id,
              position_changed: editForm.position !== selectedUser.position
            }
          }
        });
      }

      toast.success('User profile updated successfully');
      setIsEditDialogOpen(false);
      setIsConfirmRoleChangeOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('Error updating user:', error);
      toast.error(error.message || 'Failed to update user');
    } finally {
      setIsLoading(false);
    }
  };
 
  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    // Check permission
    if (!canDo(ActionCodes.USER_DEACTIVATE)) {
      toast.error('You do not have permission to deactivate users');
      return;
    }

    setIsLoading(true);
    try {
      // Deactivate user instead of deleting
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: false })
        .eq('user_id', selectedUser.user_id);

      if (error) throw error;

      // Log to audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: 'deactivate_user',
          target_type: 'user',
          target_id: selectedUser.user_id,
          target_details: {
            user_name: selectedUser.name,
            user_crm: selectedUser.crm_name
          }
        });
      }

      toast.success('User deactivated successfully');
      setIsDeleteDialogOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('Error deactivating user:', error);
      toast.error(error.message || 'Failed to deactivate user');
    } finally {
      setIsLoading(false);
    }
  };
 
   const filteredUsers = users.filter(u =>
     u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
     u.crm_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     u.email.toLowerCase().includes(searchQuery.toLowerCase())
   );
 
   const formatRole = (role: string) => role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
 
   return (
     <Card>
       <CardHeader>
         <CardTitle className="flex items-center gap-2">
           <Edit className="h-5 w-5" />
           User Profile Management
         </CardTitle>
         <CardDescription>Edit user profiles, roles, and team assignments</CardDescription>
       </CardHeader>
       <CardContent className="space-y-4">
         <div className="relative">
           <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
           <Input
             placeholder="Search by name, CRM name, or email..."
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="pl-10"
           />
         </div>
 
         <ScrollArea className="h-[400px]">
           <Table>
             <TableHeader>
               <TableRow>
                 <TableHead>Name</TableHead>
                 <TableHead>CRM Name</TableHead>
                 <TableHead>Role</TableHead>
                 <TableHead>Status</TableHead>
                 <TableHead className="text-right">Actions</TableHead>
               </TableRow>
             </TableHeader>
             <TableBody>
               {filteredUsers.map((user) => (
                 <TableRow key={user.id} className={!user.is_active ? 'opacity-50' : ''}>
                   <TableCell className="font-medium">{user.name}</TableCell>
                   <TableCell>
                     <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                       {user.crm_name || '-'}
                     </code>
                   </TableCell>
                   <TableCell>
                     <Badge className={roleColors[user.role || 'agent']}>
                       {formatRole(user.role || 'agent')}
                     </Badge>
                   </TableCell>
                   <TableCell>
                     <Badge variant={user.is_active ? 'default' : 'secondary'}>
                       {user.is_active ? 'Active' : 'Inactive'}
                     </Badge>
                   </TableCell>
                  <TableCell className="text-right space-x-2">
                      {canDo(ActionCodes.USER_UPDATE_PROFILE) && (
                        <Button variant="ghost" size="sm" onClick={() => handleEditUser(user)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                      {canDo(ActionCodes.USER_DEACTIVATE) && user.is_active && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedUser(user);
                            setIsDeleteDialogOpen(true);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                      {!canDo(ActionCodes.USER_UPDATE_PROFILE) && !canDo(ActionCodes.USER_DEACTIVATE) && (
                        <span className="text-xs text-muted-foreground">View only</span>
                      )}
                    </TableCell>
                 </TableRow>
               ))}
               {filteredUsers.length === 0 && (
                 <TableRow>
                   <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                     {isLoading ? 'Loading...' : 'No users found'}
                   </TableCell>
                 </TableRow>
               )}
             </TableBody>
           </Table>
         </ScrollArea>
 
         {/* Edit Dialog */}
         <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
           <DialogContent className="max-w-2xl">
             <DialogHeader>
               <DialogTitle>Edit User Profile</DialogTitle>
               <DialogDescription>Update user information, role, and team assignments</DialogDescription>
             </DialogHeader>
             <div className="grid grid-cols-2 gap-4 py-4">
               <div className="space-y-2">
                 <Label>Name *</Label>
                 <Input
                   value={editForm.name || ''}
                   onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                 />
               </div>
               <div className="space-y-2">
                 <Label>CRM Name</Label>
                 <Input
                   value={editForm.crm_name || ''}
                   onChange={(e) => setEditForm({ ...editForm, crm_name: e.target.value })}
                 />
               </div>
              <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    Role *
                    {isDangerous(ActionCodes.USER_UPDATE_ROLE) && (
                      <AlertTriangle className="h-4 w-4 text-yellow-500" />
                    )}
                  </Label>
                  <Select 
                    value={editRole} 
                    onValueChange={(v) => setEditRole(v as AppRole)}
                    disabled={!canDo(ActionCodes.USER_UPDATE_ROLE)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {formatRole(role)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!canDo(ActionCodes.USER_UPDATE_ROLE) && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ShieldAlert className="h-3 w-3" />
                      You don't have permission to change roles
                    </p>
                  )}
                </div>
               <div className="space-y-2">
                 <Label>Position</Label>
                 <Input
                   value={editForm.position || ''}
                   onChange={(e) => setEditForm({ ...editForm, position: e.target.value })}
                 />
               </div>
               <div className="space-y-2">
                 <Label>Team</Label>
                 <Select
                   value={editForm.team_id || 'none'}
                   onValueChange={(v) => setEditForm({ ...editForm, team_id: v === 'none' ? null : v })}
                 >
                   <SelectTrigger>
                     <SelectValue placeholder="Select team..." />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="none">No Team</SelectItem>
                     {teams.map((team) => (
                       <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
               </div>
               <div className="space-y-2">
                 <Label>Business Unit</Label>
                 <Select
                   value={editForm.business_unit_id || 'none'}
                   onValueChange={(v) => setEditForm({ ...editForm, business_unit_id: v === 'none' ? null : v })}
                 >
                   <SelectTrigger>
                     <SelectValue placeholder="Select business unit..." />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="none">No Business Unit</SelectItem>
                     {businessUnits.map((bu) => (
                       <SelectItem key={bu.id} value={bu.id}>{bu.name}</SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
               </div>
               <div className="space-y-2">
                 <Label>Gmail Email</Label>
                 <Input
                   type="email"
                   value={editForm.gmail_email || ''}
                   onChange={(e) => setEditForm({ ...editForm, gmail_email: e.target.value })}
                 />
               </div>
               <div className="space-y-2">
                 <Label>51Talk Email</Label>
                 <Input
                   type="email"
                   value={editForm.fiftyone_email || ''}
                   onChange={(e) => setEditForm({ ...editForm, fiftyone_email: e.target.value })}
                 />
               </div>
               <div className="space-y-2">
                 <Label>Phone Number</Label>
                 <Input
                   value={editForm.phone_number || ''}
                   onChange={(e) => setEditForm({ ...editForm, phone_number: e.target.value })}
                 />
               </div>
               <div className="space-y-2">
                 <Label>Recovery Email</Label>
                 <Input
                   type="email"
                   value={editForm.recovery_email || ''}
                   onChange={(e) => setEditForm({ ...editForm, recovery_email: e.target.value })}
                 />
               </div>
               <div className="col-span-2 flex items-center gap-2">
                 <Label>Status:</Label>
                 <Select
                   value={editForm.is_active ? 'active' : 'inactive'}
                   onValueChange={(v) => setEditForm({ ...editForm, is_active: v === 'active' })}
                 >
                   <SelectTrigger className="w-32">
                     <SelectValue />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="active">Active</SelectItem>
                     <SelectItem value="inactive">Inactive</SelectItem>
                   </SelectContent>
                 </Select>
               </div>
             </div>
             <DialogFooter>
               <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                 <X className="mr-2 h-4 w-4" />
                 Cancel
               </Button>
               <Button onClick={handleSaveUser} disabled={isLoading || !editForm.name}>
                 <Save className="mr-2 h-4 w-4" />
                 Save Changes
               </Button>
             </DialogFooter>
           </DialogContent>
         </Dialog>
 
          {/* Delete Confirmation Dialog */}
          <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {isDangerous(ActionCodes.USER_DEACTIVATE) && (
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                  )}
                  Deactivate User
                </DialogTitle>
                <DialogDescription>
                  Are you sure you want to deactivate {selectedUser?.name}? They will no longer be able to log in.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>Cancel</Button>
                <Button variant="destructive" onClick={handleDeleteUser} disabled={isLoading}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Deactivate
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Role Change Confirmation Dialog */}
          <AlertDialog open={isConfirmRoleChangeOpen} onOpenChange={setIsConfirmRoleChangeOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-yellow-500" />
                  Confirm Role Change
                </AlertDialogTitle>
                <AlertDialogDescription>
                  You are about to change {selectedUser?.name}'s role from{' '}
                  <Badge className={roleColors[selectedUser?.role || 'agent']}>
                    {formatRole(selectedUser?.role || 'agent')}
                  </Badge>{' '}
                  to{' '}
                  <Badge className={roleColors[editRole]}>
                    {formatRole(editRole)}
                  </Badge>.
                  <br /><br />
                  This will affect their access permissions across the system. Are you sure?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setIsConfirmRoleChangeOpen(false)}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction onClick={handleSaveUser}>
                  Confirm Change
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    );
  }
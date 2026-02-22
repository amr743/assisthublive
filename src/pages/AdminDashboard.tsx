import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Users, Building2, Cpu, UserPlus, Settings, ChevronRight, UserCog, History, Trash2, Eye, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CredentialsOperatingSystem } from '@/components/credentials/CredentialsOperatingSystem';
import { ShiftScheduleManager } from '@/components/admin/ShiftScheduleManager';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CreateCredentialsDialog } from '@/components/role-overview/CreateCredentialsDialog';
import { UserProfileEditor } from '@/components/admin/UserProfileEditor';
import { AdminActivityHistory } from '@/components/admin/AdminActivityHistory';
import { RolePermissionsSummary } from '@/components/admin/RolePermissionsSummary';
import { formatDistanceToNow, format } from 'date-fns';
import { toast } from 'sonner';

interface SystemStats {
  totalUsers: number;
  totalTeams: number;
  totalBusinessUnits: number;
  aiUsersEnabled: number;
}

interface RecentUser {
  id: string;
  user_id: string;
  name: string;
  crm_name: string | null;
  email: string;
  created_at: string;
  position: string | null;
  team_id: string | null;
  role?: string;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { role, user } = useAuth();
  const [stats, setStats] = useState<SystemStats>({
    totalUsers: 0,
    totalTeams: 0,
    totalBusinessUnits: 0,
    aiUsersEnabled: 0,
  });
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('overview');
  
  // User details dialog
  const [selectedUser, setSelectedUser] = useState<RecentUser | null>(null);
  const [showUserDetails, setShowUserDetails] = useState(false);
  
  // Delete confirmation
  const [userToDelete, setUserToDelete] = useState<RecentUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Sync orphan users
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const [profilesCountRes, profilesRes, teamsRes, businessUnitsRes, aiSettingsRes, rolesRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id, user_id, name, crm_name, email, created_at, position, team_id').order('created_at', { ascending: false }).limit(20),
        supabase.from('teams').select('id', { count: 'exact' }),
        supabase.from('business_units').select('id', { count: 'exact' }),
        supabase.from('ai_access_settings').select('id', { count: 'exact' }).eq('ai_enabled', true),
        supabase.from('user_roles').select('user_id, role'),
      ]);

      const roleMap = new Map<string, string>();
      if (rolesRes.data) {
        rolesRes.data.forEach((r: { user_id: string; role: string }) => {
          roleMap.set(r.user_id, r.role);
        });
      }

      setStats({
        totalUsers: profilesCountRes.count || 0,
        totalTeams: teamsRes.count || 0,
        totalBusinessUnits: businessUnitsRes.count || 0,
        aiUsersEnabled: aiSettingsRes.count || 0,
      });

      if (profilesRes.data) {
        const usersWithRoles = profilesRes.data.map((u: RecentUser) => ({
          ...u,
          role: roleMap.get(u.user_id) || 'agent',
        }));
        setRecentUsers(usersWithRoles);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    
    setIsDeleting(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) {
        toast.error('Session expired. Please log in again.');
        return;
      }

      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { targetUserId: userToDelete.user_id },
        headers: { Authorization: `Bearer ${session.session.access_token}` },
      });

      if (error) {
        console.error('Delete error:', error);
        toast.error(error.message || 'Failed to delete user');
        return;
      }

      if (data?.success) {
        toast.success(data.message || 'User deleted successfully');
        setUserToDelete(null);
        fetchDashboardData();
      } else {
        toast.error(data?.message || 'Failed to delete user');
      }
    } catch (err) {
      console.error('Delete error:', err);
      toast.error('Failed to delete user');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSyncOrphanUsers = async () => {
    setIsSyncing(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) {
        toast.error('Session expired. Please log in again.');
        return;
      }

      const { data, error } = await supabase.functions.invoke('sync-orphan-users', {
        headers: { Authorization: `Bearer ${session.session.access_token}` },
      });

      if (error) {
        console.error('Sync error:', error);
        toast.error(error.message || 'Failed to sync users');
        return;
      }

      if (data?.success) {
        if (data.synced > 0) {
          toast.success(`Synced ${data.synced} orphan user(s) successfully`);
          fetchDashboardData(); // Refresh the data
        } else {
          toast.info(data.message || 'No orphan users found');
        }
      } else {
        toast.error(data?.message || 'Failed to sync users');
      }
    } catch (err) {
      console.error('Sync error:', err);
      toast.error('Failed to sync orphan users');
    } finally {
      setIsSyncing(false);
    }
  };

  if (role !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Shield className="h-12 w-12 mx-auto text-destructive mb-4" />
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>You don't have permission to access the Admin Dashboard.</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button onClick={() => navigate('/')}>Go to Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-blue-500' },
    { label: 'Teams', value: stats.totalTeams, icon: Building2, color: 'text-green-500' },
    { label: 'Business Units', value: stats.totalBusinessUnits, icon: Building2, color: 'text-purple-500' },
    { label: 'AI Enabled Users', value: stats.aiUsersEnabled, icon: Cpu, color: 'text-orange-500' },
  ];

  const quickActions = [
    { title: 'Create User Credentials', description: 'Add new users to the system', icon: UserPlus, onClick: () => setShowCreateDialog(true), primary: true },
    { title: 'Sync Orphan Users', description: 'Fix users missing profiles', icon: RefreshCw, onClick: handleSyncOrphanUsers, loading: isSyncing },
    { title: 'Activity History', description: 'View all admin actions', icon: History, onClick: () => setActiveTab('activity') },
    { title: 'User Profiles', description: 'Edit user profiles and roles', icon: UserCog, onClick: () => setActiveTab('users') },
    { title: 'Manage Roles', description: 'View and manage user roles', icon: Users, onClick: () => navigate('/role-overview') },
    { title: 'AI Access Control', description: 'Configure AI usage limits', icon: Cpu, onClick: () => navigate('/system-settings') },
    { title: 'System Settings', description: 'Configure system preferences', icon: Settings, onClick: () => navigate('/system-settings') },
  ];

  const formatRole = (r: string) => r.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Shield className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">System administration and user management</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="credentials">Credentials</TabsTrigger>
          <TabsTrigger value="users">User Profiles</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="activity">Activity History</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((stat) => (
              <Card key={stat.label}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                      <p className="text-3xl font-bold">{isLoading ? '...' : stat.value}</p>
                    </div>
                    <stat.icon className={`h-8 w-8 ${stat.color} opacity-80`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Quick Actions</CardTitle>
              <CardDescription>Common administrative tasks</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {quickActions.map((action) => (
                  <Button 
                    key={action.title} 
                    variant={action.primary ? 'default' : 'outline'} 
                    className="h-auto py-4 px-4 justify-start" 
                    onClick={action.onClick}
                    disabled={'loading' in action && action.loading}
                  >
                    <action.icon className={`h-5 w-5 mr-3 flex-shrink-0 ${'loading' in action && action.loading ? 'animate-spin' : ''}`} />
                    <div className="text-left">
                      <p className="font-medium">{'loading' in action && action.loading ? 'Syncing...' : action.title}</p>
                      <p className={`text-xs ${action.primary ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{action.description}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 ml-auto opacity-50" />
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Users with Actions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Recent Users</CardTitle>
                <CardDescription>Recently created user accounts</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => setActiveTab('users')}>View All</Button>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : recentUsers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No users found</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>CRM Name</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentUsers.slice(0, 5).map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.name}</TableCell>
                        <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{u.crm_name || '-'}</code></TableCell>
                        <TableCell><Badge variant="secondary">{formatRole(u.role || 'agent')}</Badge></TableCell>
                        <TableCell className="text-muted-foreground">{formatDistanceToNow(new Date(u.created_at), { addSuffix: true })}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedUser(u); setShowUserDetails(true); }}><Eye className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setUserToDelete(u)} disabled={u.user_id === user?.id}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="credentials">
          <CredentialsOperatingSystem />
        </TabsContent>

        <TabsContent value="users">
          <UserProfileEditor />
        </TabsContent>

        <TabsContent value="permissions">
          <RolePermissionsSummary />
        </TabsContent>

        <TabsContent value="activity">
          <AdminActivityHistory />
        </TabsContent>

        <TabsContent value="schedule">
          <ShiftScheduleManager />
        </TabsContent>
      </Tabs>

      {/* User Details Dialog */}
      <Dialog open={showUserDetails} onOpenChange={setShowUserDetails}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            <DialogDescription>Detailed information for {selectedUser?.name}</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">{selectedUser.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">CRM Name</p>
                  <p className="font-medium font-mono">{selectedUser.crm_name || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">{selectedUser.email}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Role</p>
                  <Badge>{formatRole(selectedUser.role || 'agent')}</Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Position</p>
                  <p className="font-medium">{selectedUser.position || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Created</p>
                  <p className="font-medium">{format(new Date(selectedUser.created_at), 'MMM d, yyyy h:mm a')}</p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowUserDetails(false)}>Close</Button>
                <Button onClick={() => { setShowUserDetails(false); setActiveTab('users'); }}>Edit Profile</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>Are you sure you want to delete {userToDelete?.name}? This action cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm"><strong>Name:</strong> {userToDelete?.name}</p>
            <p className="text-sm"><strong>CRM Name:</strong> {userToDelete?.crm_name}</p>
            <p className="text-sm"><strong>Email:</strong> {userToDelete?.email}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUserToDelete(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteUser} disabled={isDeleting}>{isDeleting ? 'Deleting...' : 'Delete User'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Credentials Dialog */}
      <CreateCredentialsDialog open={showCreateDialog} onOpenChange={setShowCreateDialog} onSuccess={fetchDashboardData} triggerButton={false} />
    </div>
  );
}

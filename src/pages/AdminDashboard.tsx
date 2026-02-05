 import { useState, useEffect } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { Shield, Users, Building2, Cpu, UserPlus, Settings, ChevronRight, UserCog } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CreateCredentialsDialog } from '@/components/role-overview/CreateCredentialsDialog';
 import { UserProfileEditor } from '@/components/admin/UserProfileEditor';
import { formatDistanceToNow } from 'date-fns';

interface SystemStats {
  totalUsers: number;
  totalTeams: number;
  totalBusinessUnits: number;
  aiUsersEnabled: number;
}

interface RecentUser {
  id: string;
  name: string;
  crm_name: string | null;
  email: string;
  created_at: string;
  role?: string;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [stats, setStats] = useState<SystemStats>({
    totalUsers: 0,
    totalTeams: 0,
    totalBusinessUnits: 0,
    aiUsersEnabled: 0,
  });
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
   const [activeView, setActiveView] = useState<'overview' | 'users'>('overview');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      // Fetch all stats in parallel
      const [profilesRes, teamsRes, businessUnitsRes, aiSettingsRes, rolesRes] = await Promise.all([
        supabase.from('profiles').select('id, name, crm_name, email, created_at').order('created_at', { ascending: false }).limit(10),
        supabase.from('teams').select('id', { count: 'exact' }),
        supabase.from('business_units').select('id', { count: 'exact' }),
        supabase.from('ai_access_settings').select('id', { count: 'exact' }).eq('ai_enabled', true),
        supabase.from('user_roles').select('user_id, role'),
      ]);

      // Build a map of user_id to role
      const roleMap = new Map<string, string>();
      if (rolesRes.data) {
        rolesRes.data.forEach((r: { user_id: string; role: string }) => {
          roleMap.set(r.user_id, r.role);
        });
      }

      setStats({
        totalUsers: profilesRes.data?.length || 0,
        totalTeams: teamsRes.count || 0,
        totalBusinessUnits: businessUnitsRes.count || 0,
        aiUsersEnabled: aiSettingsRes.count || 0,
      });

      if (profilesRes.data) {
        // Fetch user_id mapping from profiles for role lookup
        const { data: profileUserIds } = await supabase
          .from('profiles')
          .select('id, user_id');
        
        const profileToUserMap = new Map<string, string>();
        profileUserIds?.forEach((p: { id: string; user_id: string }) => {
          profileToUserMap.set(p.id, p.user_id);
        });
        
        const usersWithRoles = profilesRes.data.map(user => {
          const userId = profileToUserMap.get(user.id);
          return {
            ...user,
            role: userId ? roleMap.get(userId) || 'agent' : 'agent',
          };
        });
        setRecentUsers(usersWithRoles.slice(0, 5));
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Redirect non-admin users
  if (role !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Shield className="h-12 w-12 mx-auto text-destructive mb-4" />
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              You don't have permission to access the Admin Dashboard.
            </CardDescription>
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
    {
      title: 'Create User Credentials',
      description: 'Add new users to the system',
      icon: UserPlus,
      onClick: () => setShowCreateDialog(true),
      primary: true,
    },
    {
      title: 'Manage Roles',
      description: 'View and manage user roles',
      icon: Users,
      onClick: () => navigate('/role-overview'),
    },
    {
      title: 'AI Access Control',
      description: 'Configure AI usage limits',
      icon: Cpu,
      onClick: () => navigate('/system-settings'),
    },
    {
      title: 'System Settings',
      description: 'Configure system preferences',
      icon: Settings,
      onClick: () => navigate('/system-settings'),
    },
     {
       title: 'User Profiles',
       description: 'Edit user profiles and roles',
       icon: UserCog,
       onClick: () => setActiveView('users'),
     },
  ];

  const formatRole = (role: string) => {
    return role.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Shield className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">System administration and user management</p>
        </div>
      </div>

       {activeView === 'users' ? (
         <div className="space-y-4">
           <Button variant="outline" onClick={() => setActiveView('overview')}>
             ← Back to Overview
           </Button>
           <UserProfileEditor />
         </div>
       ) : (
         <>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {quickActions.map((action) => (
              <Button
                key={action.title}
                variant={action.primary ? 'default' : 'outline'}
                className="h-auto py-4 px-4 justify-start"
                onClick={action.onClick}
              >
                <action.icon className="h-5 w-5 mr-3 flex-shrink-0" />
                <div className="text-left">
                  <p className="font-medium">{action.title}</p>
                  <p className={`text-xs ${action.primary ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                    {action.description}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 ml-auto opacity-50" />
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Users */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">Recent Users</CardTitle>
            <CardDescription>Recently created user accounts</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/role-overview')}>
            View All
          </Button>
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {user.crm_name || '-'}
                      </code>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{formatRole(user.role || 'agent')}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(user.created_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Credentials Dialog */}
      <CreateCredentialsDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={fetchDashboardData}
        triggerButton={false}
      />
         </>
       )}
    </div>
  );
}

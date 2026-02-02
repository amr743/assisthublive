import { useState, useEffect } from 'react';
import { Users, Shield, UserPlus, Settings, Building, GitBranch } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { CreateCredentialsDialog } from '@/components/role-overview/CreateCredentialsDialog';
import { OrganizationHierarchy } from '@/components/role-overview/OrganizationHierarchy';
import { supabase } from '@/integrations/supabase/client';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

interface UserProfile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  crm_name: string | null;
  position: string | null;
  team_id: string | null;
  role?: string;
  team_name?: string;
}

interface Team {
  id: string;
  name: string;
}

export default function RoleOverview() {
  const { role } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRoles: 13,
    pendingApprovals: 0,
    permissions: 14
  });

  const canCreateCredentials = role === 'admin';
  const canMoveAgents = ['admin', 'business_line_manager', 'operation_manager'].includes(role);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch users with roles
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('*');

      const { data: rolesData } = await supabase
        .from('user_roles')
        .select('user_id, role');

      const { data: teamsData } = await supabase
        .from('teams')
        .select('id, name');

      if (profilesData && rolesData) {
        const usersWithRoles = profilesData.map(profile => {
          const userRole = rolesData.find(r => r.user_id === profile.user_id);
          const team = teamsData?.find(t => t.id === profile.team_id);
          return {
            ...profile,
            role: userRole?.role || 'agent',
            team_name: team?.name || 'Unassigned'
          };
        });
        setUsers(usersWithRoles);
        setStats(prev => ({ ...prev, totalUsers: usersWithRoles.length }));
      }

      if (teamsData) {
        setTeams(teamsData);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMoveAgent = async (userId: string, newTeamId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ team_id: newTeamId })
        .eq('user_id', userId);

      if (error) throw error;

      toast.success('Agent moved successfully');
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to move agent');
    }
  };

  const roleColors: Record<string, string> = {
    business_line_manager: 'bg-purple-600 text-white',
    operation_manager: 'bg-blue-600 text-white',
    team_leader: 'bg-cyan-600 text-white',
    agent: 'bg-muted text-muted-foreground',
    coach: 'bg-teal-600 text-white',
    senior_agent: 'bg-slate-600 text-white',
    admin: 'bg-destructive text-destructive-foreground',
    realtime_analyst: 'bg-green-600 text-white',
    reporting_team: 'bg-indigo-600 text-white',
    lnd_management: 'bg-orange-600 text-white',
    trainer: 'bg-yellow-600 text-black',
    trainee: 'bg-amber-500 text-black',
    quality: 'bg-pink-600 text-white'
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Role Overview</h1>
          <p className="text-muted-foreground">User roles and permissions management</p>
        </div>
        {canCreateCredentials && <CreateCredentialsDialog />}
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUsers}</div>
            <p className="text-xs text-muted-foreground">Active accounts</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Roles</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalRoles}</div>
            <p className="text-xs text-muted-foreground">Defined roles</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Teams</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teams.length}</div>
            <p className="text-xs text-muted-foreground">Active teams</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Permissions</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.permissions}</div>
            <p className="text-xs text-muted-foreground">Tab access rules</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="hierarchy" className="space-y-4">
        <TabsList>
          <TabsTrigger value="hierarchy">
            <GitBranch className="mr-2 h-4 w-4" />
            Organization Hierarchy
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="mr-2 h-4 w-4" />
            User Management
          </TabsTrigger>
        </TabsList>

        <TabsContent value="hierarchy">
          <OrganizationHierarchy />
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>User Directory</CardTitle>
              <CardDescription>
                {canMoveAgents ? 'Manage users and move agents between teams' : 'View all users in the organization'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>CRM Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Team</TableHead>
                    {canMoveAgents && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell>{user.crm_name || '-'}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Badge className={roleColors[user.role || 'agent']}>
                          {(user.role || 'agent').replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>{user.team_name}</TableCell>
                      {canMoveAgents && (
                        <TableCell>
                          <Select
                            value={user.team_id || ''}
                            onValueChange={(value) => handleMoveAgent(user.user_id, value)}
                          >
                            <SelectTrigger className="w-[180px]">
                              <SelectValue placeholder="Move to team..." />
                            </SelectTrigger>
                            <SelectContent>
                              {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id}>
                                  {team.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={canMoveAgents ? 6 : 5} className="text-center text-muted-foreground py-8">
                        {isLoading ? 'Loading users...' : 'No users found'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {!canCreateCredentials && (
        <Card className="border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="pt-6">
            <p className="text-sm text-yellow-600 dark:text-yellow-400">
              <strong>Note:</strong> Your role does not have permission to create user credentials. 
              Contact an administrator if you need to add new users.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

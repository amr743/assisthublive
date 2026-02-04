import { useState, useEffect } from 'react';
import { Users, Shield, Building, GitBranch, ArrowRightLeft, Crown, UserCog } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { CreateCredentialsDialog } from '@/components/role-overview/CreateCredentialsDialog';
import { OrganizationHierarchy } from '@/components/role-overview/OrganizationHierarchy';
import { AdminCredentialsManager } from '@/components/role-overview/AdminCredentialsManager';
import { TeamProfileManager } from '@/components/role-overview/TeamProfileManager';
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
import { Label } from '@/components/ui/label';

interface UserProfile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  crm_name: string | null;
  position: string | null;
  team_id: string | null;
  business_unit_id: string | null;
  role?: string;
  team_name?: string;
  business_unit_name?: string;
}

interface Team {
  id: string;
  name: string;
  leader_id: string | null;
}

interface BusinessUnit {
  id: string;
  name: string;
  manager_id: string | null;
}

export default function RoleOverview() {
  const { role, profile: currentProfile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [businessUnits, setBusinessUnits] = useState<BusinessUnit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBusinessUnit, setSelectedBusinessUnit] = useState<string>('all');
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRoles: 13,
    pendingApprovals: 0,
    permissions: 14
  });

  // Admin only can create credentials
  const canCreateCredentials = role === 'admin';
  // Admin, OM, BLM can move agents
  const canMoveAgents = ['admin', 'business_line_manager', 'operation_manager'].includes(role);
  // Only BLM and Admin can move Team Leaders between business units
  const canMoveTeamLeaders = ['admin', 'business_line_manager'].includes(role);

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
        .select('id, name, leader_id');

      const { data: businessUnitsData } = await supabase
        .from('business_units')
        .select('id, name, manager_id');

      if (profilesData && rolesData) {
        const usersWithRoles = profilesData.map(profile => {
          const userRole = rolesData.find(r => r.user_id === profile.user_id);
          const team = teamsData?.find(t => t.id === profile.team_id);
          const businessUnit = businessUnitsData?.find(bu => bu.id === profile.business_unit_id);
          return {
            ...profile,
            role: userRole?.role || 'agent',
            team_name: team?.name || 'Unassigned',
            business_unit_name: businessUnit?.name || 'Unassigned'
          };
        });
        setUsers(usersWithRoles);
        setStats(prev => ({ ...prev, totalUsers: usersWithRoles.length }));
      }

      if (teamsData) {
        setTeams(teamsData);
      }

      if (businessUnitsData) {
        setBusinessUnits(businessUnitsData);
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

      toast.success('Agent moved to new team successfully');
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to move agent');
    }
  };

  const handleMoveToBusinessUnit = async (userId: string, newBusinessUnitId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ business_unit_id: newBusinessUnitId })
        .eq('user_id', userId);

      if (error) throw error;

      toast.success('User moved to new business unit successfully');
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to move user');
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

  // Filter teams based on role
  // OM can only see teams within their business unit
  // BLM/Admin can see all teams
  const getAvailableTeams = () => {
    if (role === 'operation_manager' && currentProfile?.business_unit_id) {
      // For OM, filter teams that are in their business unit
      // This would require teams to have a business_unit_id field
      // For now, show all teams
      return teams;
    }
    return teams;
  };

  // Filter users based on role for the table
  const getFilteredUsers = () => {
    let filteredUsers = users;
    
    // Filter by selected business unit if not 'all'
    if (selectedBusinessUnit !== 'all') {
      filteredUsers = filteredUsers.filter(u => u.business_unit_id === selectedBusinessUnit);
    }
    
    return filteredUsers;
  };

  const availableTeams = getAvailableTeams();
  const filteredUsers = getFilteredUsers();

  // Check if user is a Team Leader (for BLM's team leader movement feature)
  const isTeamLeader = (userRole: string | undefined) => userRole === 'team_leader';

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
            <CardTitle className="text-sm font-medium">Business Units</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{businessUnits.length}</div>
            <p className="text-xs text-muted-foreground">Active business units</p>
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
          {canMoveAgents && (
            <TabsTrigger value="movements">
              <ArrowRightLeft className="mr-2 h-4 w-4" />
              Staff Movements
            </TabsTrigger>
          )}
          {role === 'admin' && (
            <TabsTrigger value="admin-management">
              <Crown className="mr-2 h-4 w-4" />
              Admin Management
            </TabsTrigger>
          )}
          {(role === 'admin' || role === 'team_leader') && (
            <TabsTrigger value="team-profile">
              <UserCog className="mr-2 h-4 w-4" />
              Team Profile
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="hierarchy">
          <OrganizationHierarchy />
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>User Directory</CardTitle>
              <CardDescription>
                View all users in the organization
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
                    <TableHead>Business Unit</TableHead>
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
                      <TableCell>{user.business_unit_name}</TableCell>
                    </TableRow>
                  ))}
                  {users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        {isLoading ? 'Loading users...' : 'No users found'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {canMoveAgents && (
          <TabsContent value="movements">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Staff Movements</CardTitle>
                    <CardDescription>
                      {role === 'operation_manager' 
                        ? 'Move agents between teams within your business unit'
                        : 'Move agents and team leaders across teams and business units'}
                    </CardDescription>
                  </div>
                  {canMoveTeamLeaders && businessUnits.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Label>Filter by Business Unit:</Label>
                      <Select value={selectedBusinessUnit} onValueChange={setSelectedBusinessUnit}>
                        <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="All Business Units" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Business Units</SelectItem>
                          {businessUnits.map((bu) => (
                            <SelectItem key={bu.id} value={bu.id}>
                              {bu.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Current Role</TableHead>
                      <TableHead>Current Team</TableHead>
                      <TableHead>Move to Team</TableHead>
                      {canMoveTeamLeaders && <TableHead>Move to Business Unit</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => {
                      // OM can only move agents, seniors, coaches
                      // BLM can also move team leaders
                      const canMoveThisUser = canMoveTeamLeaders 
                        ? ['agent', 'senior_agent', 'coach', 'team_leader'].includes(user.role || '')
                        : ['agent', 'senior_agent', 'coach'].includes(user.role || '');
                      
                      if (!canMoveThisUser) return null;

                      return (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium">{user.name}</TableCell>
                          <TableCell>
                            <Badge className={roleColors[user.role || 'agent']}>
                              {(user.role || 'agent').replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell>{user.team_name}</TableCell>
                          <TableCell>
                            <Select
                              value={user.team_id || ''}
                              onValueChange={(value) => handleMoveAgent(user.user_id, value)}
                            >
                              <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Move to team..." />
                              </SelectTrigger>
                              <SelectContent>
                                {availableTeams.map((team) => (
                                  <SelectItem key={team.id} value={team.id}>
                                    {team.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          {canMoveTeamLeaders && (
                            <TableCell>
                              {isTeamLeader(user.role) && (
                                <Select
                                  value={user.business_unit_id || ''}
                                  onValueChange={(value) => handleMoveToBusinessUnit(user.user_id, value)}
                                >
                                  <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder="Move to BU..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {businessUnits.map((bu) => (
                                      <SelectItem key={bu.id} value={bu.id}>
                                        {bu.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                    {filteredUsers.filter(u => ['agent', 'senior_agent', 'coach', 'team_leader'].includes(u.role || '')).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={canMoveTeamLeaders ? 5 : 4} className="text-center text-muted-foreground py-8">
                          {isLoading ? 'Loading users...' : 'No movable users found'}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {role === 'admin' && (
          <TabsContent value="admin-management">
            <AdminCredentialsManager />
          </TabsContent>
        )}

        {(role === 'admin' || role === 'team_leader') && (
          <TabsContent value="team-profile">
            <TeamProfileManager />
          </TabsContent>
        )}
      </Tabs>

      {!canCreateCredentials && (
        <Card className="border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="pt-6">
            <p className="text-sm text-yellow-600 dark:text-yellow-400">
              <strong>Note:</strong> Your role ({role.replace('_', ' ')}) does not have permission to create user credentials. 
              {role === 'operation_manager' && ' You can move agents between teams within your business unit.'}
              {role === 'business_line_manager' && ' You can move agents and team leaders across business units.'}
              {' Contact an administrator if you need to add new users.'}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

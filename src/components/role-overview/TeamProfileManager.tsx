import { useState, useEffect } from 'react';
import { Users, UserPlus, UserMinus, Search, Crown, ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  DialogTrigger,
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
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useActionAccess, ActionCodes } from '@/hooks/useActionAccess';

interface Team {
  id: string;
  name: string;
  leader_id: string | null;
}

interface TeamMember {
  id: string;
  user_id: string;
  name: string;
  crm_name: string | null;
  position: string | null;
  role?: string;
}

interface AvailableUser {
  user_id: string;
  name: string;
  crm_name: string | null;
}

export function TeamProfileManager() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [isCreateTeamOpen, setIsCreateTeamOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Action permissions
  const { canDo, loading: permissionsLoading } = useActionAccess([
    ActionCodes.TEAM_CREATE,
    ActionCodes.TEAM_VIEW,
    ActionCodes.TEAM_ADD_MEMBER,
    ActionCodes.TEAM_REMOVE_MEMBER,
    ActionCodes.TEAM_SET_LEADER,
    ActionCodes.TEAM_DELETE,
  ]);

  useEffect(() => {
    fetchTeams();
    fetchAvailableUsers();
  }, []);

  useEffect(() => {
    if (selectedTeam) {
      fetchTeamMembers(selectedTeam);
    }
  }, [selectedTeam]);

  const fetchTeams = async () => {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .order('name');
    
    if (!error && data) {
      setTeams(data);
      if (data.length > 0 && !selectedTeam) {
        setSelectedTeam(data[0].id);
      }
    }
  };

  const fetchTeamMembers = async (teamId: string) => {
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('id, user_id, name, crm_name, position')
      .eq('team_id', teamId)
      .eq('is_active', true);
    
    if (!error && profiles) {
      // Fetch roles for these users
      const userIds = profiles.map(p => p.user_id);
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', userIds);

      const membersWithRoles = profiles.map(p => ({
        ...p,
        role: roles?.find(r => r.user_id === p.user_id)?.role || 'agent'
      }));
      setTeamMembers(membersWithRoles);
    }
  };

  const fetchAvailableUsers = async () => {
    // Get users not in any team
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .is('team_id', null)
      .eq('is_active', true)
      .order('name');
    
    if (!error && data) {
      setAvailableUsers(data);
    }
  };

  const handleAddMember = async (userId: string) => {
    if (!selectedTeam) return;
    
    // Check permission
    if (!canDo(ActionCodes.TEAM_ADD_MEMBER)) {
      toast.error('You do not have permission to add team members');
      return;
    }
    
    setIsLoading(true);
    const userToAdd = availableUsers.find(u => u.user_id === userId);
    
    const { error } = await supabase
      .from('profiles')
      .update({ team_id: selectedTeam })
      .eq('user_id', userId);

    if (error) {
      toast.error('Failed to add member');
    } else {
      // Log to audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: 'add_team_member',
          target_type: 'team',
          target_id: selectedTeam,
          target_details: {
            team_name: currentTeam?.name,
            member_id: userId,
            member_name: userToAdd?.name,
            member_crm: userToAdd?.crm_name
          }
        });
      }
      toast.success('Member added to team');
      fetchTeamMembers(selectedTeam);
      fetchAvailableUsers();
      setIsAddDialogOpen(false);
    }
    setIsLoading(false);
  };

  const handleRemoveMember = async (userId: string) => {
    // Check permission
    if (!canDo(ActionCodes.TEAM_REMOVE_MEMBER)) {
      toast.error('You do not have permission to remove team members');
      return;
    }
    
    setIsLoading(true);
    const memberToRemove = teamMembers.find(m => m.user_id === userId);
    
    const { error } = await supabase
      .from('profiles')
      .update({ team_id: null })
      .eq('user_id', userId);

    if (error) {
      toast.error('Failed to remove member');
    } else {
      // Log to audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: 'remove_team_member',
          target_type: 'team',
          target_id: selectedTeam,
          target_details: {
            team_name: currentTeam?.name,
            member_id: userId,
            member_name: memberToRemove?.name,
            member_crm: memberToRemove?.crm_name
          }
        });
      }
      toast.success('Member removed from team');
      fetchTeamMembers(selectedTeam);
      fetchAvailableUsers();
    }
    setIsLoading(false);
  };

  const handleSetLeader = async (userId: string) => {
    if (!selectedTeam) return;
    
    // Check permission
    if (!canDo(ActionCodes.TEAM_SET_LEADER)) {
      toast.error('You do not have permission to set team leaders');
      return;
    }
    
    setIsLoading(true);
    const leaderMember = teamMembers.find(m => m.user_id === userId);
    
    const { error } = await supabase
      .from('teams')
      .update({ leader_id: userId })
      .eq('id', selectedTeam);

    if (error) {
      toast.error('Failed to set team leader');
    } else {
      // Log to audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: 'set_team_leader',
          target_type: 'team',
          target_id: selectedTeam,
          target_details: {
            team_name: currentTeam?.name,
            leader_id: userId,
            leader_name: leaderMember?.name,
            leader_crm: leaderMember?.crm_name
          }
        });
      }
      toast.success('Team leader updated');
      fetchTeams();
    }
    setIsLoading(false);
  };

  const handleCreateTeam = async () => {
    if (!newTeamName.trim()) return;
    
    // Check permission
    if (!canDo(ActionCodes.TEAM_CREATE)) {
      toast.error('You do not have permission to create teams');
      return;
    }
    
    setIsLoading(true);
    const { data: newTeam, error } = await supabase
      .from('teams')
      .insert({ name: newTeamName.trim() })
      .select()
      .single();

    if (error) {
      toast.error('Failed to create team');
    } else {
      // Log to audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: 'create_team',
          target_type: 'team',
          target_id: newTeam?.id,
          target_details: {
            team_name: newTeamName.trim()
          }
        });
      }
      toast.success('Team created');
      setNewTeamName('');
      setIsCreateTeamOpen(false);
      fetchTeams();
    }
    setIsLoading(false);
  };

  const currentTeam = teams.find(t => t.id === selectedTeam);
  const filteredAvailableUsers = availableUsers.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.crm_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const roleColors: Record<string, string> = {
    team_leader: 'bg-cyan-600 text-white',
    agent: 'bg-muted text-muted-foreground',
    coach: 'bg-teal-600 text-white',
    senior_agent: 'bg-slate-600 text-white',
    trainer: 'bg-yellow-600 text-black',
    trainee: 'bg-amber-500 text-black',
  };

  return (
    <Card>
      <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Team Profile Management
              </CardTitle>
              <CardDescription>
                Manage team members and assignments
              </CardDescription>
            </div>
            {canDo(ActionCodes.TEAM_CREATE) && (
              <Dialog open={isCreateTeamOpen} onOpenChange={setIsCreateTeamOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <UserPlus className="mr-2 h-4 w-4" />
                    Create Team
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Team</DialogTitle>
                    <DialogDescription>Enter the name for the new team</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Team Name</Label>
                      <Input
                        value={newTeamName}
                        onChange={(e) => setNewTeamName(e.target.value)}
                        placeholder="Enter team name..."
                      />
                    </div>
                    <Button onClick={handleCreateTeam} disabled={!newTeamName.trim() || isLoading}>
                      Create Team
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Team Selector */}
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <Label>Select Team</Label>
            <Select value={selectedTeam} onValueChange={setSelectedTeam}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a team..." />
              </SelectTrigger>
              <SelectContent>
                {teams.map((team) => (
                  <SelectItem key={team.id} value={team.id}>
                    {team.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedTeam && canDo(ActionCodes.TEAM_ADD_MEMBER) && (
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="mt-6">
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Member
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Team Member</DialogTitle>
                  <DialogDescription>Search and add users to {currentTeam?.name}</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name or CRM name..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2">
                      {filteredAvailableUsers.map((user) => (
                        <div 
                          key={user.user_id} 
                          className="flex items-center justify-between p-3 border rounded-lg"
                        >
                          <div>
                            <p className="font-medium">{user.name}</p>
                            <p className="text-sm text-muted-foreground">{user.crm_name || 'No CRM Name'}</p>
                          </div>
                          <Button 
                            size="sm" 
                            onClick={() => handleAddMember(user.user_id)}
                            disabled={isLoading}
                          >
                            Add
                          </Button>
                        </div>
                      ))}
                      {filteredAvailableUsers.length === 0 && (
                        <p className="text-center text-muted-foreground py-8">
                          No available users found
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Team Members Table */}
        {selectedTeam && (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>CRM Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Position</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teamMembers.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {member.name}
                        {currentTeam?.leader_id === member.user_id && (
                          <Crown className="h-4 w-4 text-yellow-500" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{member.crm_name || '-'}</TableCell>
                    <TableCell>
                      <Badge className={roleColors[member.role || 'agent']}>
                        {(member.role || 'agent').replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>{member.position || '-'}</TableCell>
                    <TableCell className="text-right space-x-2">
                      {currentTeam?.leader_id !== member.user_id && canDo(ActionCodes.TEAM_SET_LEADER) && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleSetLeader(member.user_id)}
                          disabled={isLoading}
                          title="Set as Team Leader"
                        >
                          <Crown className="h-4 w-4" />
                        </Button>
                      )}
                      {canDo(ActionCodes.TEAM_REMOVE_MEMBER) && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleRemoveMember(member.user_id)}
                          disabled={isLoading}
                          title="Remove from team"
                        >
                          <UserMinus className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {teamMembers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      No members in this team
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

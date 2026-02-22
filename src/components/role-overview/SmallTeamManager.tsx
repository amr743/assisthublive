import { useState, useEffect } from 'react';
import { Users, UserPlus, UserMinus, Search, Plus, ChevronDown, ChevronRight } from 'lucide-react';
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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useActionAccess, ActionCodes } from '@/hooks/useActionAccess';
import { useAuth } from '@/contexts/AuthContext';

interface Team {
  id: string;
  name: string;
  leader_id: string | null;
}

interface SmallTeamMember {
  user_id: string;
  name: string;
  crm_name: string | null;
  role?: string;
}

interface SmallTeamGroup {
  team: Team;
  members: SmallTeamMember[];
}

export function SmallTeamManager() {
  const { role, profile } = useAuth();
  const [bigTeams, setBigTeams] = useState<Team[]>([]);
  const [selectedBigTeam, setSelectedBigTeam] = useState<string>('');
  const [smallTeams, setSmallTeams] = useState<SmallTeamGroup[]>([]);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [assigningToTeam, setAssigningToTeam] = useState<string | null>(null);
  const [newSmallTeamName, setNewSmallTeamName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableMembers, setAvailableMembers] = useState<SmallTeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const { canDo } = useActionAccess([
    ActionCodes.TEAM_CREATE,
    ActionCodes.TEAM_ADD_MEMBER,
    ActionCodes.TEAM_REMOVE_MEMBER,
  ]);

  // Admin and TL always have full small team management access
  const isPrivileged = role === 'admin' || role === 'team_leader';
  const canCreate = isPrivileged || canDo(ActionCodes.TEAM_CREATE);
  const canAdd = isPrivileged || canDo(ActionCodes.TEAM_ADD_MEMBER);
  const canRemove = isPrivileged || canDo(ActionCodes.TEAM_REMOVE_MEMBER);

  useEffect(() => {
    fetchBigTeams();
  }, []);

  useEffect(() => {
    if (selectedBigTeam) {
      fetchSmallTeams();
    }
  }, [selectedBigTeam]);

  // Auto-select TL's own team
  useEffect(() => {
    if (role === 'team_leader' && profile?.team_id && bigTeams.length > 0) {
      const tlTeam = bigTeams.find(t => t.id === profile.team_id);
      if (tlTeam) setSelectedBigTeam(tlTeam.id);
    }
  }, [role, profile, bigTeams]);

  const fetchBigTeams = async () => {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .order('name');
    
    if (!error && data) {
      setBigTeams(data);
      if (data.length > 0) setSelectedBigTeam(data[0].id);
    }
  };

  const fetchSmallTeams = async () => {
    // Get all small teams (teams used as small_team_id)
    // First get profiles that belong to the selected big team
    const { data: bigTeamProfiles } = await supabase
      .from('profiles')
      .select('user_id, small_team_id')
      .eq('team_id', selectedBigTeam)
      .eq('is_active', true);

    if (!bigTeamProfiles) return;

    // Get unique small_team_ids 
    const smallTeamIds = [...new Set(
      bigTeamProfiles
        .map(p => p.small_team_id)
        .filter((id): id is string => id !== null)
    )];

    if (smallTeamIds.length === 0) {
      setSmallTeams([]);
      return;
    }

    // Fetch small team details
    const { data: teams } = await supabase
      .from('teams')
      .select('*')
      .in('id', smallTeamIds);

    if (!teams) return;

    // Fetch members for each small team
    const groups: SmallTeamGroup[] = [];
    for (const team of teams) {
      const { data: members } = await supabase
        .from('profiles')
        .select('user_id, name, crm_name')
        .eq('small_team_id', team.id)
        .eq('team_id', selectedBigTeam)
        .eq('is_active', true);

      if (members) {
        // Fetch roles
        const userIds = members.map(m => m.user_id);
        const { data: roles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds);

        groups.push({
          team,
          members: members.map(m => ({
            ...m,
            role: roles?.find(r => r.user_id === m.user_id)?.role || 'agent'
          }))
        });
      }
    }

    setSmallTeams(groups);
  };

  const fetchAvailableMembers = async (smallTeamId: string) => {
    // Get big team members who are NOT in any small team
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .eq('team_id', selectedBigTeam)
      .is('small_team_id', null)
      .eq('is_active', true)
      .order('name');
    
    if (!error && data) {
      setAvailableMembers(data);
    }
    setAssigningToTeam(smallTeamId);
    setIsAssignOpen(true);
  };

  const handleCreateSmallTeam = async () => {
    if (!newSmallTeamName.trim()) return;

    setIsLoading(true);
    const { data: newTeam, error } = await supabase
      .from('teams')
      .insert({ name: newSmallTeamName.trim() })
      .select()
      .single();

    if (error) {
      toast.error('Failed to create small team');
    } else {
      // Log audit
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('admin_audit_log').insert({
          admin_id: user.id,
          action_type: 'create_small_team',
          target_type: 'team',
          target_id: newTeam?.id,
          target_details: {
            small_team_name: newSmallTeamName.trim(),
            parent_team_id: selectedBigTeam
          }
        });
      }
      toast.success('Small team created');
      setNewSmallTeamName('');
      setIsCreateOpen(false);
      fetchSmallTeams();
    }
    setIsLoading(false);
  };

  const handleAssignMember = async (userId: string) => {
    if (!assigningToTeam) return;

    setIsLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({ small_team_id: assigningToTeam })
      .eq('user_id', userId);

    if (error) {
      toast.error('Failed to assign member');
    } else {
      toast.success('Member assigned to small team');
      fetchSmallTeams();
      // Refresh available members
      fetchAvailableMembers(assigningToTeam);
    }
    setIsLoading(false);
  };

  const handleRemoveMember = async (userId: string) => {
    setIsLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({ small_team_id: null })
      .eq('user_id', userId);

    if (error) {
      toast.error('Failed to remove member');
    } else {
      toast.success('Member removed from small team');
      fetchSmallTeams();
    }
    setIsLoading(false);
  };

  const filteredMembers = availableMembers.filter(m =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.crm_name?.toLowerCase().includes(searchQuery.toLowerCase())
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
              Small Team Management
            </CardTitle>
            <CardDescription>
              Create and manage small teams (sub-groups) within big teams
            </CardDescription>
          </div>
          {canCreate && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Small Team
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Small Team</DialogTitle>
                  <DialogDescription>
                    Create a sub-group within the selected big team
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Small Team Name</Label>
                    <Input
                      value={newSmallTeamName}
                      onChange={(e) => setNewSmallTeamName(e.target.value)}
                      placeholder="e.g., Alpha Squad, Morning Shift..."
                    />
                  </div>
                  <Button 
                    onClick={handleCreateSmallTeam} 
                    disabled={!newSmallTeamName.trim() || isLoading}
                    className="w-full"
                  >
                    Create Small Team
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Big Team Selector */}
        <div className="space-y-2">
          <Label>Select Big Team</Label>
          <Select value={selectedBigTeam} onValueChange={setSelectedBigTeam}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a team..." />
            </SelectTrigger>
            <SelectContent>
              {bigTeams.map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Small Teams List */}
        {smallTeams.length === 0 && selectedBigTeam ? (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>No small teams in this team yet</p>
            <p className="text-sm">Create one to organize sub-groups</p>
          </div>
        ) : (
          <div className="space-y-2">
            {smallTeams.map((group) => (
              <Collapsible
                key={group.team.id}
                open={expandedTeam === group.team.id}
                onOpenChange={() => setExpandedTeam(
                  expandedTeam === group.team.id ? null : group.team.id
                )}
              >
                <CollapsibleTrigger asChild>
                  <div className="flex items-center justify-between p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      {expandedTeam === group.team.id ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      <span className="font-medium">{group.team.name}</span>
                      <Badge variant="secondary">{group.members.length} members</Badge>
                    </div>
                    {canAdd && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          fetchAvailableMembers(group.team.id);
                        }}
                      >
                        <UserPlus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="ml-8 mt-2 space-y-1">
                    {group.members.map((member) => (
                      <div
                        key={member.user_id}
                        className="flex items-center justify-between p-2 rounded border-l-2 border-primary/20 pl-4"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{member.name}</span>
                          {member.crm_name && (
                            <span className="text-xs text-muted-foreground">({member.crm_name})</span>
                          )}
                          <Badge className={`text-xs ${roleColors[member.role || 'agent']}`}>
                            {(member.role || 'agent').replace('_', ' ')}
                          </Badge>
                        </div>
                        {canRemove && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveMember(member.user_id)}
                            disabled={isLoading}
                          >
                            <UserMinus className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {group.members.length === 0 && (
                      <p className="text-sm text-muted-foreground py-2 pl-4">No members yet</p>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        )}

        {/* Assign Member Dialog */}
        <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Member to Small Team</DialogTitle>
              <DialogDescription>
                Select a team member to assign to this small team
              </DialogDescription>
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
                  {filteredMembers.map((member) => (
                    <div
                      key={member.user_id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-sm text-muted-foreground">{member.crm_name || 'No CRM Name'}</p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleAssignMember(member.user_id)}
                        disabled={isLoading}
                      >
                        Add
                      </Button>
                    </div>
                  ))}
                  {filteredMembers.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">
                      No available members without a small team
                    </p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

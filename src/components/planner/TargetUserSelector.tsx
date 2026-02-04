import { useState, useEffect } from 'react';
import { Users, Search } from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface TeamMember {
  user_id: string;
  name: string;
  crm_name: string | null;
  team_name?: string;
}

interface TargetUserSelectorProps {
  selectedUserId: string | null;
  onUserSelect: (userId: string, crmName: string | null) => void;
}

export function TargetUserSelector({ selectedUserId, onUserSelect }: TargetUserSelectorProps) {
  const [open, setOpen] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeamMembers();
  }, []);

  const fetchTeamMembers = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get hierarchy profiles using RPC
      const { data: profiles } = await supabase.rpc('get_hierarchy_profiles', {
        _user_id: user.id
      });

      if (profiles) {
        // Fetch teams for team names
        const teamIds = [...new Set(profiles.map((p: any) => p.team_id).filter(Boolean))];
        const { data: teams } = await supabase
          .from('teams')
          .select('id, name')
          .in('id', teamIds);

        const teamMap = new Map(teams?.map(t => [t.id, t.name]) || []);

        const members: TeamMember[] = profiles.map((p: any) => ({
          user_id: p.user_id,
          name: p.name,
          crm_name: p.crm_name,
          team_name: p.team_id ? teamMap.get(p.team_id) : undefined,
        }));

        setTeamMembers(members);
      }
    } catch (error) {
      console.error('Error fetching team members:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedUser = teamMembers.find(m => m.user_id === selectedUserId);

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <Users className="h-4 w-4" />
        Create Plan For
      </Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between"
          >
            {selectedUser ? (
              <div className="flex items-center gap-2">
                <span>{selectedUser.name}</span>
                {selectedUser.crm_name && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedUser.crm_name}
                  </Badge>
                )}
              </div>
            ) : (
              <span className="text-muted-foreground">Select team member...</span>
            )}
            <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-full p-0" align="start">
          <Command>
            <CommandInput placeholder="Search by name or CRM..." />
            <CommandList>
              <CommandEmpty>No team member found.</CommandEmpty>
              <CommandGroup>
                {loading ? (
                  <CommandItem disabled>Loading...</CommandItem>
                ) : (
                  teamMembers.map((member) => (
                    <CommandItem
                      key={member.user_id}
                      value={`${member.name} ${member.crm_name || ''}`}
                      onSelect={() => {
                        onUserSelect(member.user_id, member.crm_name);
                        setOpen(false);
                      }}
                      className={cn(
                        'flex items-center justify-between',
                        selectedUserId === member.user_id && 'bg-accent'
                      )}
                    >
                      <div className="flex flex-col">
                        <span className="font-medium">{member.name}</span>
                        {member.team_name && (
                          <span className="text-xs text-muted-foreground">{member.team_name}</span>
                        )}
                      </div>
                      {member.crm_name && (
                        <Badge variant="outline" className="text-xs">
                          {member.crm_name}
                        </Badge>
                      )}
                    </CommandItem>
                  ))
                )}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

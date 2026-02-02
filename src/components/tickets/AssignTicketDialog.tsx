import { useState, useEffect } from 'react';
import { UserPlus, Search, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface Agent {
  user_id: string;
  name: string;
  crm_name: string | null;
  team_name: string | null;
  open_tickets: number;
}

interface AssignTicketDialogProps {
  ticketId: string;
  ticketSubject: string;
  onAssigned: () => void;
  disabled?: boolean;
}

export function AssignTicketDialog({ 
  ticketId, 
  ticketSubject, 
  onAssigned,
  disabled 
}: AssignTicketDialogProps) {
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  // Determine if user can assign to all or just small team
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isManagement = ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'quality', 'trainer'].includes(role);

  useEffect(() => {
    if (open) {
      fetchAgents();
    }
  }, [open]);

  const fetchAgents = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      let agentIds: string[] = [];

      // Get accessible agent IDs based on role
      if (isSeniorOrCoach) {
        // Seniors/Coaches can only assign to their small team
        const { data: smallTeamIds } = await supabase.rpc('get_small_team_members', { _user_id: user.id });
        agentIds = smallTeamIds || [];
      } else if (isManagement) {
        // Management can assign to anyone in their hierarchy
        const { data: hierarchyIds } = await supabase.rpc('get_hierarchy_members', { _user_id: user.id });
        agentIds = hierarchyIds || [];
      }

      if (agentIds.length === 0) {
        setAgents([]);
        return;
      }

      // Fetch profiles with team info
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('user_id, name, crm_name, teams:team_id(name)')
        .in('user_id', agentIds);

      if (error) throw error;

      // Get open ticket counts for each agent
      const { data: ticketCounts } = await supabase
        .from('tickets')
        .select('assigned_to')
        .in('assigned_to', agentIds)
        .eq('status', 'open');

      const countMap = new Map<string, number>();
      ticketCounts?.forEach(t => {
        if (t.assigned_to) {
          countMap.set(t.assigned_to, (countMap.get(t.assigned_to) || 0) + 1);
        }
      });

      const agentList: Agent[] = (profiles || []).map(p => ({
        user_id: p.user_id,
        name: p.name,
        crm_name: p.crm_name,
        team_name: (p.teams as any)?.name || null,
        open_tickets: countMap.get(p.user_id) || 0,
      }));

      // Sort by name
      agentList.sort((a, b) => a.name.localeCompare(b.name));
      
      setAgents(agentList);
    } catch (error) {
      console.error('Error fetching agents:', error);
      toast.error('Failed to load agents');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedAgent || !user) return;

    setIsAssigning(true);
    try {
      const { error } = await supabase
        .from('tickets')
        .update({
          assigned_to: selectedAgent.user_id,
          assigned_by: user.id,
          assigned_at: new Date().toISOString(),
          status: 'in_progress',
        })
        .eq('id', ticketId);

      if (error) throw error;

      // Send notification (optional - if edge function exists)
      try {
        await supabase.functions.invoke('send-coaching-notification', {
          body: {
            type: 'ticket_assigned',
            recipientId: selectedAgent.user_id,
            ticketId,
            message: `You have been assigned a new ticket: "${ticketSubject}"`,
          },
        });
      } catch {
        // Notification is optional, don't fail if it errors
      }

      toast.success(`Ticket assigned to ${selectedAgent.name}`);
      setOpen(false);
      setSelectedAgent(null);
      onAssigned();
    } catch (error: any) {
      console.error('Error assigning ticket:', error);
      toast.error(error.message || 'Failed to assign ticket');
    } finally {
      setIsAssigning(false);
    }
  };

  const filteredAgents = agents.filter(agent => {
    const query = searchQuery.toLowerCase();
    return (
      agent.name.toLowerCase().includes(query) ||
      agent.crm_name?.toLowerCase().includes(query) ||
      agent.team_name?.toLowerCase().includes(query)
    );
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <UserPlus className="mr-1 h-3 w-3" />
          Assign
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Assign Ticket
          </DialogTitle>
          <DialogDescription>
            Select an agent to assign this ticket to
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Ticket</Label>
            <p className="text-sm font-medium">{ticketSubject}</p>
          </div>

          <div className="space-y-2">
            <Label>Search Agent</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, CRM, or team..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Available Agents</Label>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredAgents.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No agents found
              </p>
            ) : (
              <ScrollArea className="h-[200px] border rounded-md">
                <div className="p-2 space-y-1">
                  {filteredAgents.map((agent) => (
                    <button
                      key={agent.user_id}
                      onClick={() => setSelectedAgent(agent)}
                      className={`
                        w-full flex items-center justify-between p-3 rounded-lg text-left transition-colors
                        ${selectedAgent?.user_id === agent.user_id 
                          ? 'bg-primary text-primary-foreground' 
                          : 'hover:bg-muted'
                        }
                      `}
                    >
                      <div>
                        <p className="font-medium text-sm">{agent.name}</p>
                        <p className={`text-xs ${selectedAgent?.user_id === agent.user_id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                          {agent.crm_name || 'No CRM'} • {agent.team_name || 'No Team'}
                        </p>
                      </div>
                      <Badge 
                        variant={selectedAgent?.user_id === agent.user_id ? 'secondary' : 'outline'}
                        className="text-xs"
                      >
                        {agent.open_tickets} open
                      </Badge>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAssign} 
              disabled={!selectedAgent || isAssigning}
            >
              {isAssigning ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Assign Ticket
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

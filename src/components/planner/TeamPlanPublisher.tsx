import { useState, useEffect } from 'react';
import { Users, CheckSquare, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PoolDistribution {
  pool: string;
  percentage: number;
  label: string;
}

interface TeamMember {
  id: string;
  full_name: string;
  crm_name: string;
  role?: string;
}

interface TeamPlanPublisherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPublished?: () => void;
}

const DEFAULT_POOLS: PoolDistribution[] = [
  { pool: 'M0', percentage: 0, label: 'M0 (New Registration)' },
  { pool: 'M1', percentage: 0, label: 'M1 (1 Month)' },
  { pool: 'UPGRADE', percentage: 0, label: 'Upgrade (2 Months)' },
  { pool: 'PERIOD', percentage: 0, label: 'Period (3+ Months)' },
];

export function TeamPlanPublisher({ open, onOpenChange, onPublished }: TeamPlanPublisherProps) {
  const { role, user } = useAuth();
  const [pools, setPools] = useState<PoolDistribution[]>(DEFAULT_POOLS);
  const [manualTaskTitle, setManualTaskTitle] = useState('');
  const [manualTaskDesc, setManualTaskDesc] = useState('');
  const [manualTasks, setManualTasks] = useState<Array<{ title: string; description: string }>>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [planDate, setPlanDate] = useState(new Date().toISOString().split('T')[0]);

  const isSenior = role === 'senior_agent';
  const publishLabel = isSenior ? 'Publish to Small Team' : 'Publish to Team';

  useEffect(() => {
    if (open) {
      fetchTeamMembers();
    }
  }, [open]);

  const fetchTeamMembers = async () => {
    setIsLoading(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      let memberIds: string[] = [];

      if (isSenior) {
        // Senior Agents: get small team members
        const { data } = await supabase.rpc('get_small_team_members', {
          _user_id: authUser.id
        });
        memberIds = data || [];
      } else {
        // Team Leaders+: get full team members
        const { data: teamId } = await supabase.rpc('get_user_team_id', {
          _user_id: authUser.id
        });
        if (teamId) {
          const { data } = await supabase.rpc('get_team_member_ids', {
            _team_id: teamId
          });
          memberIds = data || [];
        }
      }

      // Filter out self
      memberIds = memberIds.filter(id => id !== authUser.id);

      if (memberIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles_public')
          .select('user_id, name, crm_name')
          .in('user_id', memberIds);

        if (profiles) {
          setTeamMembers(profiles.map(p => ({
            id: p.user_id,
            full_name: p.name || 'Unknown',
            crm_name: p.crm_name || ''
          })));
          // Select all by default
          setSelectedMembers(new Set(profiles.map(p => p.user_id)));
        }
      }
    } catch (error) {
      console.error('Error fetching team members:', error);
      toast.error('Failed to load team members');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleAll = (selected: boolean) => {
    if (selected) {
      setSelectedMembers(new Set(teamMembers.map(m => m.id)));
    } else {
      setSelectedMembers(new Set());
    }
  };

  const toggleMember = (memberId: string) => {
    const next = new Set(selectedMembers);
    if (next.has(memberId)) {
      next.delete(memberId);
    } else {
      next.add(memberId);
    }
    setSelectedMembers(next);
  };

  const addManualTask = () => {
    if (!manualTaskTitle.trim()) return;
    setManualTasks(prev => [...prev, { title: manualTaskTitle.trim(), description: manualTaskDesc.trim() }]);
    setManualTaskTitle('');
    setManualTaskDesc('');
  };

  const removeManualTask = (index: number) => {
    setManualTasks(prev => prev.filter((_, i) => i !== index));
  };

  const handlePublish = async () => {
    if (selectedMembers.size === 0) {
      toast.error('Select at least one team member');
      return;
    }

    setIsPublishing(true);
    try {
      const { data, error } = await supabase.functions.invoke('publish-team-plan', {
        body: {
          planDate,
          poolDistributions: pools.filter(p => p.percentage > 0),
          manualTasks: manualTasks.map(t => ({ title: t.title, description: t.description })),
          targetUserIds: Array.from(selectedMembers)
        }
      });

      if (error) throw error;

      if (data?.success) {
        const successCount = data.results?.filter((r: any) => r.success).length || 0;
        toast.success(`Plans published for ${successCount} team member(s)`);
        onOpenChange(false);
        onPublished?.();
      } else {
        toast.error(data?.message || 'Failed to publish plans');
      }
    } catch (error: any) {
      console.error('Error publishing team plans:', error);
      toast.error(error.message || 'Failed to publish team plans');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {publishLabel}
          </DialogTitle>
          <DialogDescription>
            Configure pool distributions and tasks, then publish to selected team members
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Plan Date */}
          <div className="space-y-1">
            <Label>Plan Date</Label>
            <Input
              type="date"
              value={planDate}
              onChange={(e) => setPlanDate(e.target.value)}
            />
          </div>

          {/* Pool Distribution */}
          <div className="space-y-3">
            <Label className="text-base font-semibold">Lead Pool Distribution</Label>
            {pools.map((pool, idx) => (
              <div key={pool.pool} className="flex items-center gap-3">
                <span className="text-sm w-44">{pool.label}</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={pool.percentage}
                  onChange={(e) => {
                    const newPools = [...pools];
                    newPools[idx].percentage = parseInt(e.target.value) || 0;
                    setPools(newPools);
                  }}
                  className="w-20"
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            ))}
          </div>

          {/* Manual Tasks */}
          <div className="space-y-2">
            <Label className="text-base font-semibold">Manual Tasks (Optional)</Label>
            {manualTasks.map((task, idx) => (
              <div key={idx} className="flex items-center gap-2 p-2 rounded bg-muted/50">
                <span className="flex-1 text-sm">{task.title}</span>
                <Button variant="ghost" size="sm" onClick={() => removeManualTask(idx)}>×</Button>
              </div>
            ))}
            <div className="flex gap-2">
              <Input
                placeholder="Task title"
                value={manualTaskTitle}
                onChange={(e) => setManualTaskTitle(e.target.value)}
                className="flex-1"
              />
              <Button variant="outline" size="sm" onClick={addManualTask} disabled={!manualTaskTitle.trim()}>
                Add
              </Button>
            </div>
            {manualTaskTitle && (
              <Textarea
                placeholder="Task description (optional)"
                value={manualTaskDesc}
                onChange={(e) => setManualTaskDesc(e.target.value)}
                rows={2}
              />
            )}
          </div>

          {/* Team Members */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">
                Team Members ({selectedMembers.size}/{teamMembers.length})
              </Label>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => toggleAll(true)}>Select All</Button>
                <Button variant="outline" size="sm" onClick={() => toggleAll(false)}>Deselect All</Button>
              </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Loading team members...
              </div>
            ) : teamMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No team members found in your hierarchy
              </p>
            ) : (
              <ScrollArea className="h-48 border rounded-md p-2">
                <div className="space-y-1">
                  {teamMembers.map((member) => (
                    <label
                      key={member.id}
                      className="flex items-center gap-3 p-2 rounded hover:bg-muted/50 cursor-pointer"
                    >
                      <Checkbox
                        checked={selectedMembers.has(member.id)}
                        onCheckedChange={() => toggleMember(member.id)}
                      />
                      <div className="flex-1">
                        <span className="text-sm font-medium">{member.full_name}</span>
                        {member.crm_name && (
                          <Badge variant="outline" className="ml-2 text-xs">{member.crm_name}</Badge>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={handlePublish}
            disabled={isPublishing || selectedMembers.size === 0}
          >
            {isPublishing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Publishing...
              </>
            ) : (
              <>
                <Users className="mr-2 h-4 w-4" />
                Publish to {selectedMembers.size} Member{selectedMembers.size !== 1 ? 's' : ''}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

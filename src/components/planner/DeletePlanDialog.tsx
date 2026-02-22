import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuditLog } from '@/hooks/useAuditLog';

interface DeletePlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planId: string | null;
  memberName: string;
  onDeleted: () => void;
}

export function DeletePlanDialog({ open, onOpenChange, planId, memberName, onDeleted }: DeletePlanDialogProps) {
  const { logAction } = useAuditLog();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!planId) return;

    setDeleting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { data: existingPlan } = await supabase
        .from('daily_game_plans')
        .select('*')
        .eq('id', planId)
        .single();

      if (existingPlan) {
        await (supabase as any).from('daily_game_plan_history').insert({
          plan_id: planId,
          task_id: null,
          user_id: existingPlan.user_id,
          event_type: 'delete',
          before_state: existingPlan,
          after_state: null,
          changed_by: user?.id || null,
        });
      }

      // Delete all tasks for this plan first
      const { error: tasksError } = await supabase
        .from('game_plan_tasks')
        .delete()
        .eq('plan_id', planId);

      if (tasksError) throw tasksError;

      // Then delete the plan record
      const { error: planError } = await supabase
        .from('daily_game_plans')
        .delete()
        .eq('id', planId);

      if (planError) throw planError;

      toast.success(`Plan deleted for ${memberName}`);
      logAction('delete', `Deleted entire plan for ${memberName}`, 'daily_game_plans', planId);
      onDeleted();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error deleting plan:', error);
      toast.error(error.message || 'Failed to delete plan');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Entire Plan</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>all tasks</strong> for <strong>{memberName}</strong> today? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete Plan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

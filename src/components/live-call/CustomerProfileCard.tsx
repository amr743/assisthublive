import { useState } from 'react';
import { User, Calendar, Target, Edit2, Save, X, Phone, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import type { Customer } from './CustomerSearch';

interface CustomerProfileCardProps {
  customer: Customer;
  onUpdate: (customer: Customer) => void;
}

export function CustomerProfileCard({ customer, onUpdate }: CustomerProfileCardProps) {
  const [isEditingBehavior, setIsEditingBehavior] = useState(false);
  const [behaviorRemark, setBehaviorRemark] = useState(customer.behavior_remark || '');
  const [isSaving, setIsSaving] = useState(false);

  const formatFollowUpPlan = (plan: string | null) => {
    if (!plan) return 'Not set';
    return plan === 'weekly' ? 'Weekly' : 'Bi-Weekly';
  };

  const formatGoalType = (type: string | null) => {
    if (!type) return 'Not set';
    const labels: Record<string, string> = {
      work: 'Work',
      learning_field: 'Learning Field',
      achievement: 'Achievement',
    };
    return labels[type] || type;
  };

  const handleSaveBehavior = async () => {
    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .update({ behavior_remark: behaviorRemark })
        .eq('id', customer.id)
        .select()
        .single();

      if (error) throw error;

      onUpdate(data as Customer);
      setIsEditingBehavior(false);
      toast({
        title: "Saved",
        description: "Behavior remark updated successfully",
      });
    } catch (error) {
      console.error('Update error:', error);
      toast({
        title: "Error",
        description: "Failed to update behavior remark",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Customer Profile
          </div>
          <Badge variant="outline">{customer.student_id}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Basic Info */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">{customer.name}</h3>
          <p className="text-sm text-muted-foreground">Student ID: {customer.student_id}</p>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {customer.age} years old
            </span>
            <span className="flex items-center gap-1">
              <Phone className="h-4 w-4" />
              {customer.phone}
            </span>
          </div>
        </div>

        {/* Follow-up Plan */}
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <Calendar className="h-5 w-5 text-primary mt-0.5" />
          <div>
            <p className="font-medium text-sm">Follow-up Plan</p>
            <p className="text-sm text-muted-foreground">
              {formatFollowUpPlan(customer.follow_up_plan)}
              {customer.follow_up_day && ` • ${customer.follow_up_day}`}
              {customer.follow_up_time && ` at ${customer.follow_up_time}`}
            </p>
          </div>
        </div>

        {/* Goal */}
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <Target className="h-5 w-5 text-primary mt-0.5" />
          <div>
            <p className="font-medium text-sm">Goal</p>
            <p className="text-sm text-muted-foreground">
              {formatGoalType(customer.goal_type)}
              {customer.goal_description && `: ${customer.goal_description}`}
            </p>
          </div>
        </div>

        {/* Behavior Remark */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-medium text-sm">Behavior Remark</p>
            {!isEditingBehavior && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingBehavior(true)}
                className="h-7 px-2"
              >
                <Edit2 className="h-3 w-3 mr-1" />
                Edit
              </Button>
            )}
          </div>
          {isEditingBehavior ? (
            <div className="space-y-2">
              <Textarea
                value={behaviorRemark}
                onChange={(e) => setBehaviorRemark(e.target.value)}
                placeholder="Add behavior notes..."
                className="min-h-[80px]"
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsEditingBehavior(false);
                    setBehaviorRemark(customer.behavior_remark || '');
                  }}
                >
                  <X className="h-4 w-4 mr-1" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveBehavior}
                  disabled={isSaving}
                >
                  <Save className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground p-3 bg-muted/50 rounded-lg">
              {customer.behavior_remark || 'No behavior notes added'}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

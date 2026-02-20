import { useState, useEffect } from 'react';
import { User, Calendar, Target, Edit2, Save, X, Phone, Clock, GraduationCap, BarChart3, AlertTriangle, TrendingUp, Lock, Unlock } from 'lucide-react';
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

const isProfileIncomplete = (customer: Customer) =>
  customer.age === 0 || customer.phone === '—' || customer.phone === '--' || customer.name.startsWith('Student ');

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

const formatPotential = (potential: string | null) => {
  if (!potential) return 'Not set';
  return potential === 'class_consumption' ? 'Class Consumption' : 'Referral';
};

const getPoolBadge = (consumption: number | null) => {
  if (consumption === null || consumption === undefined) return <Badge variant="outline">N/A</Badge>;
  if (consumption === 0) return <Badge variant="destructive">Zero Pool</Badge>;
  if (consumption >= 1 && consumption <= 7) return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30">Pool 1-7</Badge>;
  if (consumption >= 8) return <Badge className="bg-green-500/10 text-green-600 border-green-500/30">Pool 8+</Badge>;
  return <Badge variant="outline">{consumption}</Badge>;
};

export function CustomerProfileCard({ customer, onUpdate }: CustomerProfileCardProps) {
  const [isEditingBehavior, setIsEditingBehavior] = useState(false);
  const [behaviorRemark, setBehaviorRemark] = useState(customer.behavior_remark || '');
  const [isSaving, setIsSaving] = useState(false);
  const [fixedStatus, setFixedStatus] = useState<string | null>(null);
  const [isTogglingFixed, setIsTogglingFixed] = useState(false);

  // Fetch fixed_status from leads_database
  useEffect(() => {
    const fetchFixedStatus = async () => {
      try {
        const { data, error } = await supabase
          .rpc('search_lead_by_student_id', { _student_id: customer.student_id });
        if (!error && data && data.length > 0) {
          setFixedStatus(data[0].fixed_status || null);
        }
      } catch (err) {
        console.error('Error fetching fixed status:', err);
      }
    };
    fetchFixedStatus();
  }, [customer.student_id]);

  const handleToggleFixedStatus = async () => {
    setIsTogglingFixed(true);
    const newStatus = fixedStatus === 'fixed' ? 'unfixed' : 'fixed';
    try {
      const { error } = await supabase
        .rpc('update_lead_fixed_status', {
          _student_id: customer.student_id,
          _fixed_status: newStatus,
        });
      if (error) throw error;
      setFixedStatus(newStatus);
      toast({
        title: "Updated",
        description: `Schedule status set to ${newStatus}`,
      });
    } catch (err: any) {
      console.error('Error updating fixed status:', err);
      toast({
        title: "Error",
        description: "Failed to update schedule status",
        variant: "destructive",
      });
    } finally {
      setIsTogglingFixed(false);
    }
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

  const getFixedBadge = () => {
    if (!fixedStatus) return <Badge variant="outline">N/A</Badge>;
    if (fixedStatus.toLowerCase() === 'fixed') {
      return <Badge className="bg-green-500/10 text-green-600 border-green-500/30"><Lock className="h-3 w-3 mr-1" />Fixed</Badge>;
    }
    return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30"><Unlock className="h-3 w-3 mr-1" />Unfixed</Badge>;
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
        {/* Incomplete Profile Warning */}
        {isProfileIncomplete(customer) && (
          <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Profile incomplete — please add missing details (name, age, phone).
            </p>
          </div>
        )}

        {/* Basic Info */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">{customer.name}</h3>
          <p className="text-sm text-muted-foreground">Student ID: {customer.student_id}</p>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {customer.age === 0 ? '—' : `${customer.age} years old`}
            </span>
            <span className="flex items-center gap-1">
              <Phone className="h-4 w-4" />
              {customer.phone}
            </span>
          </div>
        </div>

        {/* Student Level, Consumption & Fixed Status */}
        <div className="grid grid-cols-4 gap-3">
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <GraduationCap className="h-4 w-4 text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Level</p>
            <p className="font-semibold text-sm">{customer.student_level || '—'}</p>
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <BarChart3 className="h-4 w-4 text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Consumption</p>
            <p className="font-semibold text-sm">{customer.class_consumption_pct ?? '—'}</p>
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground mb-1">Pool</p>
            {getPoolBadge(customer.class_consumption_pct)}
          </div>
          <div
            className="flex flex-col items-center p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted/80 transition-colors"
            onClick={handleToggleFixedStatus}
            title="Click to toggle fixed/unfixed status"
          >
            <p className="text-xs text-muted-foreground mb-1">Status</p>
            {isTogglingFixed ? (
              <Badge variant="outline" className="animate-pulse">...</Badge>
            ) : (
              getFixedBadge()
            )}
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

        {/* Potential */}
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <TrendingUp className="h-5 w-5 text-primary mt-0.5" />
          <div>
            <p className="font-medium text-sm">Potential</p>
            <p className="text-sm text-muted-foreground">{formatPotential(customer.potential)}</p>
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

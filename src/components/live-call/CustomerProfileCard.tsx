import { useState } from 'react';
import { User, Calendar, Target, Edit2, Save, X, Phone, Clock, GraduationCap, BarChart3, AlertTriangle, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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

const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function CustomerProfileCard({ customer, onUpdate }: CustomerProfileCardProps) {
  const [isEditingBehavior, setIsEditingBehavior] = useState(false);
  const [behaviorRemark, setBehaviorRemark] = useState(customer.behavior_remark || '');
  const [isSaving, setIsSaving] = useState(false);

  // Editable fields state
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(customer.name);

  const [isEditingFollowUp, setIsEditingFollowUp] = useState(false);
  const [editFollowUpPlan, setEditFollowUpPlan] = useState(customer.follow_up_plan || '');
  const [editFollowUpDay, setEditFollowUpDay] = useState(customer.follow_up_day || '');
  const [editFollowUpTime, setEditFollowUpTime] = useState(customer.follow_up_time || '');

  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [editGoalType, setEditGoalType] = useState(customer.goal_type || '');
  const [editGoalDesc, setEditGoalDesc] = useState(customer.goal_description || '');

  const [isEditingPotential, setIsEditingPotential] = useState(false);
  const [editPotential, setEditPotential] = useState(customer.potential || '');

  const saveField = async (updates: Record<string, any>, onDone: () => void) => {
    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .update(updates)
        .eq('id', customer.id)
        .select()
        .single();
      if (error) throw error;
      onUpdate(data as Customer);
      onDone();
      toast({ title: "Saved", description: "Profile updated successfully" });
    } catch (error) {
      console.error('Update error:', error);
      toast({ title: "Error", description: "Failed to update profile", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBehavior = () => saveField({ behavior_remark: behaviorRemark }, () => setIsEditingBehavior(false));
  const handleSaveName = () => saveField({ name: editName }, () => setIsEditingName(false));
  const handleSaveFollowUp = () => saveField({
    follow_up_plan: editFollowUpPlan || null,
    follow_up_day: editFollowUpDay || null,
    follow_up_time: editFollowUpTime || null,
  }, () => setIsEditingFollowUp(false));
  const handleSaveGoal = () => saveField({
    goal_type: editGoalType || null,
    goal_description: editGoalDesc || null,
  }, () => setIsEditingGoal(false));
  const handleSavePotential = () => saveField({ potential: editPotential || null }, () => setIsEditingPotential(false));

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
        {isProfileIncomplete(customer) && (
          <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Profile incomplete — please add missing details (name, age, phone).
            </p>
          </div>
        )}

        {/* Basic Info - Name editable */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {isEditingName ? (
              <div className="flex items-center gap-2 flex-1">
                <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8" />
                <Button size="sm" className="h-7 px-2" onClick={handleSaveName} disabled={isSaving}><Save className="h-3 w-3" /></Button>
                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setIsEditingName(false); setEditName(customer.name); }}><X className="h-3 w-3" /></Button>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-semibold text-foreground">{customer.name}</h3>
                <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => setIsEditingName(true)}><Edit2 className="h-3 w-3" /></Button>
              </>
            )}
          </div>
          <p className="text-sm text-muted-foreground">Student ID: {customer.student_id}</p>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{customer.age === 0 ? '—' : `${customer.age} years old`}</span>
            <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{customer.phone}</span>
          </div>
        </div>

        {/* Student Level, Consumption & Pool */}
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
        </div>

        {/* Follow-up Plan - Editable */}
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <Calendar className="h-5 w-5 text-primary mt-0.5" />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-medium text-sm">Follow-up Plan</p>
              {!isEditingFollowUp && (
                <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => setIsEditingFollowUp(true)}><Edit2 className="h-3 w-3" /></Button>
              )}
            </div>
            {isEditingFollowUp ? (
              <div className="space-y-2 mt-2">
                <div className="grid grid-cols-3 gap-2">
                  <Select value={editFollowUpPlan} onValueChange={setEditFollowUpPlan}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Frequency" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="bi_weekly">Bi-Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={editFollowUpDay} onValueChange={setEditFollowUpDay}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Day" /></SelectTrigger>
                    <SelectContent>
                      {daysOfWeek.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input type="time" value={editFollowUpTime} onChange={e => setEditFollowUpTime(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setIsEditingFollowUp(false); setEditFollowUpPlan(customer.follow_up_plan || ''); setEditFollowUpDay(customer.follow_up_day || ''); setEditFollowUpTime(customer.follow_up_time || ''); }}><X className="h-3 w-3 mr-1" />Cancel</Button>
                  <Button size="sm" className="h-7 px-2" onClick={handleSaveFollowUp} disabled={isSaving}><Save className="h-3 w-3 mr-1" />Save</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {formatFollowUpPlan(customer.follow_up_plan)}
                {customer.follow_up_day && ` • ${customer.follow_up_day}`}
                {customer.follow_up_time && ` at ${customer.follow_up_time}`}
              </p>
            )}
          </div>
        </div>

        {/* Goal - Editable */}
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <Target className="h-5 w-5 text-primary mt-0.5" />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-medium text-sm">Goal</p>
              {!isEditingGoal && (
                <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => setIsEditingGoal(true)}><Edit2 className="h-3 w-3" /></Button>
              )}
            </div>
            {isEditingGoal ? (
              <div className="space-y-2 mt-2">
                <Select value={editGoalType} onValueChange={setEditGoalType}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Goal type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="work">Work</SelectItem>
                    <SelectItem value="learning_field">Learning Field</SelectItem>
                    <SelectItem value="achievement">Achievement</SelectItem>
                  </SelectContent>
                </Select>
                <Input value={editGoalDesc} onChange={e => setEditGoalDesc(e.target.value)} placeholder="Goal description" className="h-8 text-xs" />
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setIsEditingGoal(false); setEditGoalType(customer.goal_type || ''); setEditGoalDesc(customer.goal_description || ''); }}><X className="h-3 w-3 mr-1" />Cancel</Button>
                  <Button size="sm" className="h-7 px-2" onClick={handleSaveGoal} disabled={isSaving}><Save className="h-3 w-3 mr-1" />Save</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {formatGoalType(customer.goal_type)}
                {customer.goal_description && `: ${customer.goal_description}`}
              </p>
            )}
          </div>
        </div>

        {/* Potential - Editable */}
        <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
          <TrendingUp className="h-5 w-5 text-primary mt-0.5" />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-medium text-sm">Potential</p>
              {!isEditingPotential && (
                <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => setIsEditingPotential(true)}><Edit2 className="h-3 w-3" /></Button>
              )}
            </div>
            {isEditingPotential ? (
              <div className="space-y-2 mt-2">
                <Select value={editPotential} onValueChange={setEditPotential}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Potential type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="class_consumption">Class Consumption</SelectItem>
                    <SelectItem value="referral">Referral</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setIsEditingPotential(false); setEditPotential(customer.potential || ''); }}><X className="h-3 w-3 mr-1" />Cancel</Button>
                  <Button size="sm" className="h-7 px-2" onClick={handleSavePotential} disabled={isSaving}><Save className="h-3 w-3 mr-1" />Save</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{formatPotential(customer.potential)}</p>
            )}
          </div>
        </div>

        {/* Behavior Remark */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-medium text-sm">Behavior Remark</p>
            {!isEditingBehavior && (
              <Button variant="ghost" size="sm" onClick={() => setIsEditingBehavior(true)} className="h-7 px-2">
                <Edit2 className="h-3 w-3 mr-1" />Edit
              </Button>
            )}
          </div>
          {isEditingBehavior ? (
            <div className="space-y-2">
              <Textarea value={behaviorRemark} onChange={(e) => setBehaviorRemark(e.target.value)} placeholder="Add behavior notes..." className="min-h-[80px]" />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => { setIsEditingBehavior(false); setBehaviorRemark(customer.behavior_remark || ''); }}><X className="h-4 w-4 mr-1" />Cancel</Button>
                <Button size="sm" onClick={handleSaveBehavior} disabled={isSaving}><Save className="h-4 w-4 mr-1" />Save</Button>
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

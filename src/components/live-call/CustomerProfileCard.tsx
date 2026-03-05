import { useState, useEffect } from 'react';
import { User, Calendar, Target, Edit2, Save, X, Phone, Clock, GraduationCap, BarChart3, AlertTriangle, TrendingUp, Snowflake, Gift } from 'lucide-react';
import { computePoolCategory } from '@/lib/poolUtils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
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
  if (potential === 'class_consumption') return 'Class Consumption';
  if (potential === 'both') return 'Both';
  return 'Referral';
};

const getPoolBadge = (pool: string | null) => {
  switch (pool) {
    case 'M0': return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/30">M0</Badge>;
    case 'M1': return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30">M1</Badge>;
    case 'UPGRADE': return <Badge className="bg-green-500/10 text-green-600 border-green-500/30">Upgrade</Badge>;
    case 'PERIOD': return <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/30">Period</Badge>;
    default: return <Badge variant="outline">N/A</Badge>;
  }
};

const getSupabaseErrorMessage = (error: unknown, fallback: string) => {
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return fallback;
};

const MONTH_OPTIONS = [
  '2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06',
  '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12',
  '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
  '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
];

const formatMonthLabel = (m: string) => {
  const [y, mo] = m.split('-');
  const date = new Date(Number(y), Number(mo) - 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

function FreezeCard({ customer, onUpdate }: { customer: Customer; onUpdate: (c: Customer) => void }) {
  const [open, setOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const freezeMonths = customer.freeze_months || [];

  const handleAddFreeze = async () => {
    if (!selectedMonth || freezeMonths.includes(selectedMonth)) return;
    setIsSaving(true);
    const updated = [...freezeMonths, selectedMonth].sort();
    try {
      const { data, error } = await supabase
        .from('customers')
        .update({ freeze_months: updated })
        .eq('id', customer.id)
        .select()
        .single();

      if (error) throw error;

      onUpdate(data as Customer);
      setSelectedMonth('');
      toast({ title: 'Freeze Added', description: `Frozen for ${formatMonthLabel(selectedMonth)}` });
    } catch (error) {
      toast({
        title: 'Error',
        description: getSupabaseErrorMessage(error, 'Failed to add freeze'),
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveFreeze = async (month: string) => {
    setIsSaving(true);
    const updated = freezeMonths.filter((m: string) => m !== month);
    try {
      const { data, error } = await supabase
        .from('customers')
        .update({ freeze_months: updated })
        .eq('id', customer.id)
        .select()
        .single();

      if (error) throw error;

      onUpdate(data as Customer);
    } catch (error) {
      toast({
        title: 'Error',
        description: getSupabaseErrorMessage(error, 'Failed to remove freeze'),
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted/80 transition-colors">
          <Snowflake className={`h-4 w-4 mb-1 ${freezeMonths.length > 0 ? 'text-blue-500' : 'text-muted-foreground'}`} />
          <p className="text-xs text-muted-foreground">Freeze</p>
          <p className="font-semibold text-sm">{freezeMonths.length > 0 ? `${freezeMonths.length} mo` : '—'}</p>
        </div>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Snowflake className="h-5 w-5 text-blue-500" />
            Freeze Schedule
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Select months where this customer will not attend classes. Frozen months will be dimmed on the fixed schedule calendar.
          </p>

          {/* Active freezes */}
          {freezeMonths.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Active Freezes</p>
              <div className="flex flex-wrap gap-2">
                {freezeMonths.map((m: string) => (
                  <Badge key={m} variant="secondary" className="gap-1 pl-2 pr-1 py-1">
                    <Snowflake className="h-3 w-3 text-blue-500" />
                    <span className="text-xs">{formatMonthLabel(m)}</span>
                    <button onClick={() => handleRemoveFreeze(m)} disabled={isSaving} className="ml-1 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Add freeze */}
          <div className="flex gap-2">
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select month to freeze" />
              </SelectTrigger>
              <SelectContent>
                {MONTH_OPTIONS.filter(m => !freezeMonths.includes(m)).map(m => (
                  <SelectItem key={m} value={m}>{formatMonthLabel(m)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleAddFreeze} disabled={!selectedMonth || isSaving}>
              <Snowflake className="h-4 w-4 mr-1" />
              Freeze
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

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

  const [isEditingConsumption, setIsEditingConsumption] = useState(false);
  const [editConsumption, setEditConsumption] = useState<string>(customer.class_consumption_pct?.toString() ?? '');

  const [isEditingAge, setIsEditingAge] = useState(false);
  const [editAge, setEditAge] = useState<string>(customer.age?.toString() ?? '0');

  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [editPhone, setEditPhone] = useState(customer.phone || '');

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
      toast({ title: 'Saved', description: 'Profile updated successfully' });
    } catch (error) {
      console.error('Update error:', error);
      toast({
        title: 'Error',
        description: getSupabaseErrorMessage(error, 'Failed to update profile'),
        variant: 'destructive',
      });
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
  const handleSaveConsumption = () => {
    const val = editConsumption.trim() === '' ? null : Number(editConsumption);
    saveField({ class_consumption_pct: val }, () => setIsEditingConsumption(false));
  };
  const handleSaveAge = () => {
    const val = editAge.trim() === '' ? 0 : Number(editAge);
    saveField({ age: val }, () => setIsEditingAge(false));
  };
  const handleSavePhone = () => {
    saveField({ phone: editPhone.trim() || '—' }, () => setIsEditingPhone(false));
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
            {/* Age - Editable */}
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {isEditingAge ? (
                <span className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                  <Input
                    type="number"
                    value={editAge}
                    onChange={e => setEditAge(e.target.value)}
                    className="h-6 w-16 text-xs p-1"
                    autoFocus
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveAge(); if (e.key === 'Escape') { setIsEditingAge(false); setEditAge(customer.age?.toString() ?? '0'); } }}
                  />
                  <Button size="sm" className="h-6 w-6 p-0" onClick={handleSaveAge} disabled={isSaving}><Save className="h-3 w-3" /></Button>
                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => { setIsEditingAge(false); setEditAge(customer.age?.toString() ?? '0'); }}><X className="h-3 w-3" /></Button>
                </span>
              ) : (
                <span className="flex items-center gap-1 cursor-pointer hover:text-foreground" onClick={() => setIsEditingAge(true)}>
                  {customer.age === 0 ? '—' : `${customer.age} years old`}
                  <Edit2 className="h-3 w-3" />
                </span>
              )}
            </span>
            {/* Phone - Editable */}
            <span className="flex items-center gap-1">
              <Phone className="h-4 w-4" />
              {isEditingPhone ? (
                <span className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                  <Input
                    type="tel"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="h-6 w-28 text-xs p-1"
                    autoFocus
                    onKeyDown={e => { if (e.key === 'Enter') handleSavePhone(); if (e.key === 'Escape') { setIsEditingPhone(false); setEditPhone(customer.phone || ''); } }}
                  />
                  <Button size="sm" className="h-6 w-6 p-0" onClick={handleSavePhone} disabled={isSaving}><Save className="h-3 w-3" /></Button>
                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => { setIsEditingPhone(false); setEditPhone(customer.phone || ''); }}><X className="h-3 w-3" /></Button>
                </span>
              ) : (
                <span className="flex items-center gap-1 cursor-pointer hover:text-foreground" onClick={() => setIsEditingPhone(true)}>
                  {customer.phone}
                  <Edit2 className="h-3 w-3" />
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Student Level, Consumption, Pool & Freeze */}
        <div className="grid grid-cols-5 gap-3">
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <GraduationCap className="h-4 w-4 text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Level</p>
            <p className="font-semibold text-sm">{customer.student_level || '—'}</p>
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted/80 transition-colors" onClick={() => setIsEditingConsumption(true)}>
            <BarChart3 className="h-4 w-4 text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Consumption</p>
            {isEditingConsumption ? (
              <div className="flex items-center gap-1 mt-1" onClick={e => e.stopPropagation()}>
                <Input
                  type="number"
                  value={editConsumption}
                  onChange={e => setEditConsumption(e.target.value)}
                  className="h-6 w-16 text-xs text-center p-1"
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') handleSaveConsumption(); if (e.key === 'Escape') { setIsEditingConsumption(false); setEditConsumption(customer.class_consumption_pct?.toString() ?? ''); } }}
                />
                <Button size="sm" className="h-6 w-6 p-0" onClick={handleSaveConsumption} disabled={isSaving}><Save className="h-3 w-3" /></Button>
                <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => { setIsEditingConsumption(false); setEditConsumption(customer.class_consumption_pct?.toString() ?? ''); }}><X className="h-3 w-3" /></Button>
              </div>
            ) : (
              <p className="font-semibold text-sm flex items-center gap-1">
                {customer.class_consumption_pct ?? '—'}
                <Edit2 className="h-3 w-3 text-muted-foreground" />
              </p>
            )}
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <BarChart3 className="h-4 w-4 text-accent-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Last Month</p>
            <p className="font-semibold text-sm">{customer.class_consumption_last_month ?? '—'}</p>
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground mb-1">Pool</p>
            {getPoolBadge(computePoolCategory(customer.registration_date) ?? customer.pool_category ?? null)}
          </div>
          <FreezeCard customer={customer} onUpdate={onUpdate} />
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
                    <SelectItem value="both">Both</SelectItem>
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

        {/* Referral Bank */}
        <ReferralBankSection customerId={customer.id} />
      </CardContent>
    </Card>
  );
}

function ReferralBankSection({ customerId }: { customerId: string }) {
  const [referrals, setReferrals] = useState<{ referral_student_id: string; referral_student_name: string | null; imported_at: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchReferrals = async () => {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('customer_referrals' as any)
        .select('referral_student_id, referral_student_name, imported_at')
        .eq('customer_id', customerId)
        .order('imported_at', { ascending: false });

      if (!error && data) {
        setReferrals(data as any[]);
      }
      setIsLoading(false);
    };
    fetchReferrals();
  }, [customerId]);

  return (
    <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
      <Gift className="h-5 w-5 text-primary mt-0.5" />
      <div className="flex-1">
        <div className="flex items-center justify-between mb-2">
          <p className="font-medium text-sm">Referral Bank</p>
          <Badge variant="outline" className="text-xs">{referrals.length}</Badge>
        </div>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Loading...</p>
        ) : referrals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No referrals recorded</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {referrals.map((r, i) => (
              <Badge key={i} variant="secondary" className="text-xs">
                {r.referral_student_name || r.referral_student_id}
                {r.referral_student_name && <span className="ml-1 opacity-60">({r.referral_student_id})</span>}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

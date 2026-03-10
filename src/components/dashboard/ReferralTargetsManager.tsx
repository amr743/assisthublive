import { useState, useEffect } from 'react';
import { Target, ChevronLeft, ChevronRight, Save, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface TargetRow {
  id?: string;
  agent_id: string;
  crm_name: string;
  leads_target: number;
  paid_target: number;
  isNew?: boolean;
}

export function ReferralTargetsManager() {
  const { user } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [targets, setTargets] = useState<TargetRow[]>([]);
  const [profiles, setProfiles] = useState<{ user_id: string; crm_name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const monthDate = `${selectedMonth}-01`;
  const displayMonth = new Date(`${selectedMonth}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  useEffect(() => {
    fetchProfiles();
  }, []);

  useEffect(() => {
    fetchTargets();
  }, [selectedMonth]);

  const fetchProfiles = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('user_id, crm_name')
      .not('crm_name', 'is', null)
      .order('crm_name');
    setProfiles(data || []);
  };

  const fetchTargets = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('referral_targets')
      .select('*')
      .eq('month', monthDate)
      .order('crm_name');

    setTargets((data as TargetRow[]) || []);
    setLoading(false);
  };

  const navigateMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const updateTarget = (index: number, field: 'leads_target' | 'paid_target', value: number) => {
    setTargets(prev => prev.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  const addMissingAgents = () => {
    const existingCrms = new Set(targets.map(t => t.crm_name.toLowerCase()));
    const missing = profiles.filter(p => p.crm_name && !existingCrms.has(p.crm_name.toLowerCase()));
    
    if (missing.length === 0) {
      toast.info('All agents already have targets for this month');
      return;
    }

    const newTargets: TargetRow[] = missing.map(p => ({
      agent_id: p.user_id,
      crm_name: p.crm_name!,
      leads_target: 20,
      paid_target: 3,
      isNew: true,
    }));

    setTargets(prev => [...prev, ...newTargets]);
    toast.success(`Added ${missing.length} agents with default targets`);
  };

  const removeTarget = (index: number) => {
    setTargets(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      // Delete existing targets for this month and re-insert all
      await supabase
        .from('referral_targets')
        .delete()
        .eq('month', monthDate);

      if (targets.length > 0) {
        const payload = targets.map(t => ({
          agent_id: t.agent_id,
          crm_name: t.crm_name,
          month: monthDate,
          leads_target: t.leads_target,
          paid_target: t.paid_target,
          created_by: user.id,
        }));

        const { error } = await supabase
          .from('referral_targets')
          .insert(payload);

        if (error) throw error;
      }

      // Also update dpr_reports for this month
      for (const t of targets) {
        await supabase
          .from('dpr_reports')
          .update({
            referral_leads_target: t.leads_target,
            referral_paid_target: t.paid_target,
          })
          .ilike('agent_crm_name', t.crm_name);
      }

      toast.success(`Referral targets saved for ${displayMonth}`);
      fetchTargets();
    } catch (err: any) {
      console.error('Error saving referral targets:', err);
      toast.error('Failed to save referral targets');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Per-Agent Referral Targets
        </CardTitle>
        <CardDescription>Set individual leads submission and paid targets for each agent per month</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Month Selector */}
        <div className="flex items-center justify-center gap-4">
          <Button variant="outline" size="icon" onClick={() => navigateMonth(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-lg font-semibold min-w-[180px] text-center">{displayMonth}</span>
          <Button variant="outline" size="icon" onClick={() => navigateMonth(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={addMissingAgents}>
            <Plus className="h-4 w-4 mr-1" />
            Add Missing Agents
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-4 text-muted-foreground">Loading targets...</div>
        ) : targets.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No targets set for this month. Click "Add Missing Agents" to initialize.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent CRM Name</TableHead>
                <TableHead className="w-[120px] text-center">Leads Target</TableHead>
                <TableHead className="w-[120px] text-center">Paid Target</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {targets.map((t, i) => (
                <TableRow key={t.id || t.crm_name} className={t.isNew ? 'bg-primary/5' : ''}>
                  <TableCell className="font-medium">{t.crm_name}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="0"
                      className="w-full text-center"
                      value={t.leads_target}
                      onChange={(e) => updateTarget(i, 'leads_target', parseInt(e.target.value) || 0)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="0"
                      className="w-full text-center"
                      value={t.paid_target}
                      onChange={(e) => updateTarget(i, 'paid_target', parseInt(e.target.value) || 0)}
                    />
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => removeTarget(i)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <Button onClick={handleSave} disabled={saving} className="w-full">
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save Referral Targets'}
        </Button>
      </CardContent>
    </Card>
  );
}

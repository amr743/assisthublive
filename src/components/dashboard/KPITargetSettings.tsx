import { useState, useEffect } from 'react';
import { Settings, Save, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { DEFAULT_KPI_CONFIG } from '@/lib/kpiCalculations';

interface TargetForm {
  iurWeight: number;
  iurTarget: number;
  sopWeight: number;
  sopTarget: number;
  classWeight: number;
  classTarget: number;
  referralWeight: number;
  referralTarget: number;
  qualityGateway: number;
}

export function KPITargetSettings() {
  const { user } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [form, setForm] = useState<TargetForm>({
    iurWeight: DEFAULT_KPI_CONFIG.iurWeight * 100,
    iurTarget: DEFAULT_KPI_CONFIG.iurTarget,
    sopWeight: DEFAULT_KPI_CONFIG.sopWeight * 100,
    sopTarget: DEFAULT_KPI_CONFIG.sopTarget,
    classWeight: DEFAULT_KPI_CONFIG.classWeight * 100,
    classTarget: DEFAULT_KPI_CONFIG.classTarget,
    referralWeight: DEFAULT_KPI_CONFIG.referralWeight * 100,
    referralTarget: DEFAULT_KPI_CONFIG.referralTarget,
    qualityGateway: DEFAULT_KPI_CONFIG.qualityGateway,
  });
  const [saving, setSaving] = useState(false);
  const [existingId, setExistingId] = useState<string | null>(null);

  const monthDate = `${selectedMonth}-01`;

  useEffect(() => {
    fetchMonthConfig();
  }, [selectedMonth]);

  const fetchMonthConfig = async () => {
    const { data } = await supabase
      .from('kpi_target_settings')
      .select('*')
      .eq('month', monthDate)
      .maybeSingle();

    if (data) {
      setExistingId(data.id);
      setForm({
        iurWeight: Number(data.iur_weight) * 100,
        iurTarget: Number(data.iur_target),
        sopWeight: Number(data.sop_weight) * 100,
        sopTarget: Number(data.sop_target),
        classWeight: Number(data.class_weight) * 100,
        classTarget: Number(data.class_target),
        referralWeight: Number(data.referral_weight) * 100,
        referralTarget: Number(data.referral_target),
        qualityGateway: Number(data.quality_gateway),
      });
    } else {
      setExistingId(null);
      // Keep current form values (don't reset to defaults so admin can copy forward)
    }
  };

  const handleSave = async () => {
    if (!user) return;

    const totalWeight = form.iurWeight + form.sopWeight + form.classWeight + form.referralWeight;
    if (Math.abs(totalWeight - 100) > 0.5) {
      toast.error(`Weights must total 100%. Currently: ${totalWeight.toFixed(1)}%`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        month: monthDate,
        iur_weight: form.iurWeight / 100,
        iur_target: form.iurTarget,
        sop_weight: form.sopWeight / 100,
        sop_target: form.sopTarget,
        class_weight: form.classWeight / 100,
        class_target: form.classTarget,
        referral_weight: form.referralWeight / 100,
        referral_target: form.referralTarget,
        quality_gateway: form.qualityGateway,
        created_by: user.id,
        updated_at: new Date().toISOString(),
      };

      if (existingId) {
        const { error } = await supabase
          .from('kpi_target_settings')
          .update(payload)
          .eq('id', existingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('kpi_target_settings')
          .insert(payload);
        if (error) throw error;
      }

      toast.success(`KPI targets saved for ${selectedMonth}`);
      fetchMonthConfig();
    } catch (err: any) {
      console.error('Error saving KPI targets:', err);
      toast.error('Failed to save targets');
    } finally {
      setSaving(false);
    }
  };

  const navigateMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const totalWeight = form.iurWeight + form.sopWeight + form.classWeight + form.referralWeight;
  const weightValid = Math.abs(totalWeight - 100) <= 0.5;

  const displayMonth = new Date(`${selectedMonth}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          KPI Target Settings
        </CardTitle>
        <CardDescription>Configure monthly weights and targets for the DPR ranking formula</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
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

        {existingId && (
          <div className="text-xs text-muted-foreground text-center">
            ✅ Custom targets exist for this month
          </div>
        )}

        {/* KPI Weights & Targets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { label: 'IUR', weightKey: 'iurWeight' as const, targetKey: 'iurTarget' as const, targetUnit: '%' },
            { label: 'SOPs Total', weightKey: 'sopWeight' as const, targetKey: 'sopTarget' as const, targetUnit: '%' },
            { label: 'Class Consumption (12+)', weightKey: 'classWeight' as const, targetKey: 'classTarget' as const, targetUnit: '%' },
            { label: 'Referrals', weightKey: 'referralWeight' as const, targetKey: 'referralTarget' as const, targetUnit: '%' },
          ].map((item) => (
            <div key={item.label} className="space-y-2 p-4 rounded-lg border bg-muted/30">
              <Label className="font-semibold">{item.label}</Label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Weight (%)</Label>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={form[item.weightKey]}
                    onChange={(e) => setForm(prev => ({ ...prev, [item.weightKey]: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Target ({item.targetUnit})</Label>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={form[item.targetKey]}
                    onChange={(e) => setForm(prev => ({ ...prev, [item.targetKey]: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quality Gateway */}
        <div className="p-4 rounded-lg border bg-muted/30 space-y-2">
          <Label className="font-semibold">Quality Gateway</Label>
          <p className="text-xs text-muted-foreground">Minimum quality score to unlock full KPI. Below this, score is proportionally reduced.</p>
          <div className="max-w-[200px]">
            <Input
              type="number"
              step="1"
              min="0"
              max="100"
              value={form.qualityGateway}
              onChange={(e) => setForm(prev => ({ ...prev, qualityGateway: parseFloat(e.target.value) || 0 }))}
            />
          </div>
        </div>

        {/* Weight total indicator */}
        <div className={`text-sm text-center font-medium ${weightValid ? 'text-emerald-500' : 'text-destructive'}`}>
          Total Weight: {totalWeight.toFixed(1)}% {weightValid ? '✓' : '(must be 100%)'}
        </div>

        <Button onClick={handleSave} disabled={saving || !weightValid} className="w-full">
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : existingId ? 'Update Targets' : 'Save Targets'}
        </Button>
      </CardContent>
    </Card>
  );
}

import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Wallet } from 'lucide-react';
import { toast } from 'sonner';

export default function Finance() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    supabase.from('payroll_summaries').select('*').order('period_month', { ascending: false }).limit(50)
      .then(({ data, error }) => { if (error) toast.error(error.message); else setRows(data || []); });
  }, []);
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><Wallet className="h-8 w-8" /> Finance & Payroll</h1>
        <p className="text-muted-foreground">Recruitment payroll and commissions (Operations only)</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Recent payroll summaries</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {rows.length === 0 && <p className="text-sm text-muted-foreground">No payroll records yet.</p>}
          {rows.map(p => (
            <div key={p.id} className="grid grid-cols-5 gap-2 border-b border-border py-2 text-sm">
              <div>{p.period_month}</div>
              <div>Base: {p.base}</div>
              <div>Commission: {p.commission}</div>
              <div>Deductions: {p.deductions}</div>
              <div className="font-semibold">Total: {p.total}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

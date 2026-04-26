import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertOctagon, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function Complaints() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: '', description: '' });

  const load = async () => {
    const { data, error } = await supabase.from('complaints').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message); else setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.description.trim()) return toast.error('Description required');
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('complaints').insert([{ ...form, raised_by: u.user?.id }]);
    if (error) return toast.error(error.message);
    toast.success('Complaint raised');
    setOpen(false); setForm({ category: '', description: '' }); load();
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><AlertOctagon className="h-8 w-8" /> Complaints</h1>
          <p className="text-muted-foreground">Operations escalations and resolution tracking</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> Raise Complaint</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Raise a Complaint</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Category</Label><Input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></div>
              <div><Label>Description *</Label><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
              <Button className="w-full" onClick={create}>Submit</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="space-y-3">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">No complaints raised.</p>}
        {rows.map(c => (
          <Card key={c.id}>
            <CardHeader><CardTitle className="flex items-center justify-between text-lg">{c.category || 'General'}<Badge variant="outline">{c.status}</Badge></CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">{c.description}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

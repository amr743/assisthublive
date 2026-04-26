import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Workflow, Plus, Bot } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function Workflows() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });

  const load = async () => {
    const { data, error } = await supabase.from('workflows').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message); else setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name.trim()) return toast.error('Name required');
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('workflows').insert([{ ...form, owner_id: u.user?.id, scope: 'personal', definition: { nodes: [], edges: [] } }]);
    if (error) return toast.error(error.message);
    toast.success('Workflow created');
    setOpen(false); setForm({ name: '', description: '' }); load();
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><Workflow className="h-8 w-8" /> Workflow Builder</h1>
          <p className="text-muted-foreground">Build no-code automations the AI agent can run on your behalf</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> New Workflow</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create Workflow</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe what this workflow should do..." /></div>
              <Button className="w-full" onClick={create}>Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-muted/30">
        <CardContent className="pt-6 flex items-start gap-3">
          <Bot className="h-5 w-5 text-primary mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">AI-powered workflow execution</p>
            <p className="text-muted-foreground">Triggers (new candidate, ticket opened, interview booked, follow-up due, etc.) call the Recruiter Assist AI to take actions: send mail, message Teams/WhatsApp, update candidate stage, add planner tasks, append to Excel, and more.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rows.length === 0 && <p className="text-muted-foreground col-span-full">No workflows yet.</p>}
        {rows.map(w => (
          <Card key={w.id}>
            <CardHeader><CardTitle className="flex items-center justify-between text-lg">{w.name}<Badge variant={w.is_published ? 'default' : 'outline'}>{w.is_published ? 'Published' : 'Draft'}</Badge></CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-1">
              <div>{w.description || 'No description'}</div>
              <div>Scope: {w.scope} · v{w.version}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

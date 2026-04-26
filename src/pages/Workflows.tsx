import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Workflow, Plus, Bot, Sparkles, Loader2, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import RecruiterAssistPanel from '@/components/recruiter/RecruiterAssistPanel';

export default function Workflows() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [useAi, setUseAi] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    const { data, error } = await supabase.from('workflows').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message); else setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name.trim()) return toast.error('Name required');
    setCreating(true);
    const { data: u } = await supabase.auth.getUser();
    let definition: any = { trigger: 'manual', actions: [] };

    if (useAi && form.description.trim()) {
      const { data, error } = await supabase.functions.invoke('ai-generate-workflow', {
        body: { description: form.description, name: form.name },
      });
      if (error) { setCreating(false); return toast.error(error.message); }
      if (data?.definition) definition = data.definition;
    }

    const { data: inserted, error } = await supabase.from('workflows').insert([{
      name: form.name,
      description: form.description,
      owner_id: u.user?.id,
      scope: 'personal',
      definition,
    }]).select('id').maybeSingle();
    setCreating(false);
    if (error) return toast.error(error.message);
    toast.success('Workflow created');
    setOpen(false); setForm({ name: '', description: '' });
    if (inserted?.id) navigate(`/workflows/${inserted.id}`);
    else load();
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
              <div>
                <Label>Description</Label>
                <Textarea
                  rows={4}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe what this workflow should do, e.g. 'When a new candidate is added, email them a welcome message and post in our Teams channel.'"
                />
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} />
                <Sparkles className="h-4 w-4 text-primary" />
                Let AI build the steps from this description
              </label>
              <Button className="w-full" onClick={create} disabled={creating}>
                {creating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {useAi ? 'Generate & Create' : 'Create'}
              </Button>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Your workflows</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rows.length === 0 && <p className="text-muted-foreground col-span-full">No workflows yet.</p>}
            {rows.map(w => {
              const def: any = w.definition || {};
              const steps = Array.isArray(def.actions) ? def.actions.length : 0;
              return (
                <Card key={w.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => navigate(`/workflows/${w.id}`)}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between text-lg">
                      <span className="truncate">{w.name}</span>
                      <Badge variant={w.is_published ? 'default' : 'outline'}>{w.is_published ? 'Published' : 'Draft'}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground space-y-2">
                    <div className="line-clamp-2">{w.description || 'No description'}</div>
                    <div className="flex items-center justify-between">
                      <span>{steps} step{steps === 1 ? '' : 's'} · trigger: {def.trigger || 'manual'}</span>
                      <ArrowRight className="h-4 w-4 text-primary" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
        <div className="lg:col-span-1">
          <RecruiterAssistPanel />
        </div>
      </div>
    </div>
  );
}

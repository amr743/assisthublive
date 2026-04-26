import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowLeft, Plus, Trash2, ArrowUp, ArrowDown, Play, Save, Sparkles, Loader2, CheckCircle2, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

type ActionType = 'send_mail' | 'send_teams' | 'send_whatsapp' | 'excel_append' | 'update_candidate_stage';

interface WfAction {
  type: ActionType;
  params: Record<string, any>;
  note?: string;
}

const ACTION_LABELS: Record<ActionType, string> = {
  send_mail: 'Send Email',
  send_teams: 'Post to Teams',
  send_whatsapp: 'Send WhatsApp',
  excel_append: 'Append to Excel',
  update_candidate_stage: 'Update Candidate Stage',
};

const ACTION_FIELDS: Record<ActionType, { key: string; label: string; type?: 'textarea' | 'text' }[]> = {
  send_mail: [
    { key: 'to', label: 'To (email)' },
    { key: 'subject', label: 'Subject' },
    { key: 'body', label: 'Body', type: 'textarea' },
  ],
  send_teams: [
    { key: 'team_id', label: 'Team ID' },
    { key: 'channel_id', label: 'Channel ID' },
    { key: 'message', label: 'Message', type: 'textarea' },
  ],
  send_whatsapp: [
    { key: 'to', label: 'To (phone)' },
    { key: 'message', label: 'Message', type: 'textarea' },
  ],
  excel_append: [
    { key: 'workbook_id', label: 'Workbook ID' },
    { key: 'worksheet', label: 'Worksheet name' },
    { key: 'values', label: 'Values JSON (e.g. [["a","b"]])', type: 'textarea' },
  ],
  update_candidate_stage: [
    { key: 'candidate_id', label: 'Candidate ID' },
    { key: 'stage', label: 'New stage (sourced/screened/interviewed/offered/hired/rejected/on_hold)' },
  ],
};

export default function WorkflowDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [wf, setWf] = useState<any>(null);
  const [actions, setActions] = useState<WfAction[]>([]);
  const [trigger, setTrigger] = useState<string>('manual');
  const [runs, setRuns] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const load = async () => {
    if (!id) return;
    const { data, error } = await supabase.from('workflows').select('*').eq('id', id).maybeSingle();
    if (error) { toast.error(error.message); return; }
    setWf(data);
    const def = (data?.definition as any) || {};
    setActions(Array.isArray(def.actions) ? def.actions : []);
    setTrigger(def.trigger || 'manual');
    const { data: r } = await supabase.from('workflow_runs').select('*').eq('workflow_id', id).order('started_at', { ascending: false }).limit(20);
    setRuns(r || []);
  };
  useEffect(() => { load(); }, [id]);

  const addAction = (type: ActionType) => {
    setActions(a => [...a, { type, params: {} }]);
  };
  const removeAction = (i: number) => setActions(a => a.filter((_, idx) => idx !== i));
  const move = (i: number, dir: -1 | 1) => {
    setActions(a => {
      const next = [...a];
      const j = i + dir;
      if (j < 0 || j >= next.length) return a;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const updateParam = (i: number, key: string, val: string) => {
    setActions(a => a.map((act, idx) => idx === i ? { ...act, params: { ...act.params, [key]: val } } : act));
  };

  const save = async () => {
    if (!id) return;
    setSaving(true);
    // best-effort: parse excel_append values as JSON if present
    const cleaned = actions.map(a => {
      if (a.type === 'excel_append' && typeof a.params.values === 'string') {
        try { return { ...a, params: { ...a.params, values: JSON.parse(a.params.values) } }; } catch { return a; }
      }
      return a;
    });
    const { error } = await supabase.from('workflows').update({
      definition: { trigger, actions: cleaned } as any,
    }).eq('id', id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success('Saved');
    load();
  };

  const togglePublished = async (val: boolean) => {
    const { error } = await supabase.from('workflows').update({ is_published: val }).eq('id', id);
    if (error) return toast.error(error.message);
    setWf({ ...wf, is_published: val });
  };

  const runNow = async () => {
    if (!id) return;
    setRunning(true);
    const { data, error } = await supabase.functions.invoke('workflow-runner', {
      body: { workflow_id: id, trigger_payload: { source: 'manual' } },
    });
    setRunning(false);
    if (error) return toast.error(error.message);
    toast.success(`Run ${data?.status || 'finished'}`);
    load();
  };

  const aiGenerate = async () => {
    if (!aiPrompt.trim()) return toast.error('Describe what the workflow should do');
    setAiBusy(true);
    const { data, error } = await supabase.functions.invoke('ai-generate-workflow', {
      body: { description: aiPrompt, name: wf?.name },
    });
    setAiBusy(false);
    if (error) return toast.error(error.message);
    if (!data?.definition) return toast.error('AI returned no definition');
    setActions(data.definition.actions || []);
    setTrigger(data.definition.trigger || 'manual');
    toast.success('AI populated workflow — review and Save');
  };

  if (!wf) return <div className="container mx-auto p-6">Loading…</div>;

  return (
    <div className="container mx-auto p-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/workflows')}><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{wf.name}</h1>
            <p className="text-sm text-muted-foreground">{wf.description || 'No description'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm">
            <Switch checked={!!wf.is_published} onCheckedChange={togglePublished} />
            <span>{wf.is_published ? 'Published' : 'Draft'}</span>
          </div>
          <Button variant="outline" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />} Save
          </Button>
          <Button onClick={runNow} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />} Run now
          </Button>
        </div>
      </div>

      <Tabs defaultValue="editor">
        <TabsList>
          <TabsTrigger value="editor">Editor</TabsTrigger>
          <TabsTrigger value="ai">AI Generate</TabsTrigger>
          <TabsTrigger value="runs">Run History ({runs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="editor" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Trigger</CardTitle></CardHeader>
            <CardContent>
              <Select value={trigger} onValueChange={setTrigger}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="new_candidate">New candidate</SelectItem>
                  <SelectItem value="ticket_opened">Ticket opened</SelectItem>
                  <SelectItem value="interview_booked">Interview booked</SelectItem>
                  <SelectItem value="follow_up_due">Follow-up due</SelectItem>
                  <SelectItem value="stage_changed">Candidate stage changed</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Actions ({actions.length})</CardTitle>
              <Select onValueChange={(v) => addAction(v as ActionType)}>
                <SelectTrigger className="w-56"><SelectValue placeholder="+ Add action" /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ACTION_LABELS) as ActionType[]).map(k => (
                    <SelectItem key={k} value={k}>{ACTION_LABELS[k]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="space-y-3">
              {actions.length === 0 && <p className="text-sm text-muted-foreground">No actions yet. Add one above or use AI Generate.</p>}
              {actions.map((act, i) => (
                <Card key={i} className="border-l-4 border-l-primary/60">
                  <CardHeader className="flex flex-row items-center justify-between py-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{i + 1}</Badge>
                      <span className="font-medium">{ACTION_LABELS[act.type]}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => move(i, 1)} disabled={i === actions.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => removeAction(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-0">
                    {ACTION_FIELDS[act.type].map(f => (
                      <div key={f.key}>
                        <Label className="text-xs">{f.label}</Label>
                        {f.type === 'textarea'
                          ? <Textarea value={String(act.params[f.key] ?? '')} onChange={e => updateParam(i, f.key, e.target.value)} rows={3} />
                          : <Input value={String(act.params[f.key] ?? '')} onChange={e => updateParam(i, f.key, e.target.value)} />}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Describe what the workflow should do</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                rows={5}
                placeholder="Example: When a new candidate is added, send them a welcome email, post a notification in our recruiting Teams channel, and move them to the screened stage."
              />
              <Button onClick={aiGenerate} disabled={aiBusy}>
                {aiBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />} Generate workflow
              </Button>
              <p className="text-xs text-muted-foreground">The AI replaces the current actions list. Review, then Save.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="runs">
          <Card>
            <CardContent className="pt-6 space-y-2">
              {runs.length === 0 && <p className="text-sm text-muted-foreground">No runs yet.</p>}
              {runs.map(r => {
                const logs = (r.outputs as any)?.logs || [];
                return (
                  <div key={r.id} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {r.status === 'succeeded'
                          ? <CheckCircle2 className="h-4 w-4 text-success" />
                          : <XCircle className="h-4 w-4 text-destructive" />}
                        <span className="font-medium capitalize">{r.status}</span>
                        <span className="text-xs text-muted-foreground">{new Date(r.started_at).toLocaleString()}</span>
                      </div>
                      <Badge variant="outline">{logs.length} steps</Badge>
                    </div>
                    {r.error && <p className="text-xs text-destructive">{r.error}</p>}
                    {logs.length > 0 && (
                      <ul className="text-xs space-y-1">
                        {logs.map((l: any, idx: number) => (
                          <li key={idx} className="flex items-center gap-2">
                            {l.ok ? <CheckCircle2 className="h-3 w-3 text-success" /> : <XCircle className="h-3 w-3 text-destructive" />}
                            <span className="font-mono">{l.action}</span>
                            {l.error && <span className="text-destructive">— {l.error}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

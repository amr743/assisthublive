import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { MessagesSquare, Send, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface Team { id: string; displayName: string; description?: string }
interface Channel { id: string; displayName: string }

export default function TeamsChannels() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ channelId: '', content: '' });

  const loadTeams = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('teams-list', { body: {} });
    setLoading(false);
    if (error || data?.error) return toast.error(error?.message || data?.error || 'Failed to load teams');
    setTeams(data?.teams || []);
  };

  const loadChannels = async (team: Team) => {
    setSelectedTeam(team);
    const { data, error } = await supabase.functions.invoke('teams-list', { body: {}, method: 'GET', headers: {} as any });
    // fallback: use direct fetch via query string
    const { data: data2, error: e2 } = await supabase.functions.invoke(`teams-list?teamId=${team.id}`, { body: {} });
    if ((e2 || data2?.error) && (error || data?.error)) return toast.error('Failed to load channels');
    setChannels((data2?.channels || data?.channels || []) as Channel[]);
  };

  useEffect(() => { loadTeams(); }, []);

  const send = async () => {
    if (!selectedTeam || !form.channelId || !form.content) return toast.error('Pick a channel and write a message');
    const { data, error } = await supabase.functions.invoke('teams-send', {
      body: { teamId: selectedTeam.id, channelId: form.channelId, content: form.content },
    });
    if (error || data?.error) return toast.error(error?.message || data?.error || 'Send failed');
    toast.success('Message posted');
    setOpen(false); setForm({ channelId: '', content: '' });
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><MessagesSquare className="h-8 w-8" /> Teams Channels</h1>
          <p className="text-muted-foreground">Microsoft Teams chat surface for recruitment coordination</p>
        </div>
        <Button variant="outline" onClick={loadTeams} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Your Teams</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {teams.length === 0 && <p className="text-sm text-muted-foreground">No teams found.</p>}
            {teams.map(t => (
              <button key={t.id} onClick={() => loadChannels(t)}
                className={`w-full text-left px-3 py-2 rounded text-sm hover:bg-muted transition ${selectedTeam?.id === t.id ? 'bg-muted font-medium' : ''}`}>
                {t.displayName}
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{selectedTeam ? `${selectedTeam.displayName} — Channels` : 'Pick a team'}</CardTitle>
              {selectedTeam && (
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild><Button size="sm"><Send className="mr-2 h-4 w-4" /> Post Message</Button></DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Post to {selectedTeam.displayName}</DialogTitle></DialogHeader>
                    <div className="space-y-3">
                      <div>
                        <Label>Channel</Label>
                        <select className="w-full border border-input rounded h-10 px-2 bg-background"
                          value={form.channelId} onChange={e => setForm({ ...form, channelId: e.target.value })}>
                          <option value="">Select channel</option>
                          {channels.map(c => <option key={c.id} value={c.id}>{c.displayName}</option>)}
                        </select>
                      </div>
                      <div><Label>Message</Label><Textarea rows={5} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} /></div>
                      <Button className="w-full" onClick={send}>Send</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {!selectedTeam && <p className="text-sm text-muted-foreground">Select a team on the left to view channels.</p>}
            {selectedTeam && channels.length === 0 && <p className="text-sm text-muted-foreground">No channels found.</p>}
            {channels.map(c => (
              <div key={c.id} className="px-3 py-2 text-sm border-b border-border">{c.displayName}</div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

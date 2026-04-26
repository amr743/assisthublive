import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Building2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';

interface Client {
  id: string;
  name: string;
  industry: string | null;
  primary_contact_name: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
  status: string | null;
  notes: string | null;
  created_at: string;
}

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', industry: '', primary_contact_name: '', primary_contact_email: '', primary_contact_phone: '', notes: '' });

  const load = async () => {
    const { data, error } = await supabase.from('clients').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message); else setClients(data || []);
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    const { error } = await supabase.from('clients').insert([form]);
    if (error) { toast.error(error.message); return; }
    toast.success('Client created');
    setOpen(false);
    setForm({ name: '', industry: '', primary_contact_name: '', primary_contact_email: '', primary_contact_phone: '', notes: '' });
    load();
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2"><Building2 className="h-8 w-8" /> Clients (B2B)</h1>
          <p className="text-muted-foreground">Manage company accounts and primary contacts</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> New Client</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create Client</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Company Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Industry</Label><Input value={form.industry} onChange={e => setForm({ ...form, industry: e.target.value })} /></div>
              <div><Label>Primary Contact Name</Label><Input value={form.primary_contact_name} onChange={e => setForm({ ...form, primary_contact_name: e.target.value })} /></div>
              <div><Label>Email</Label><Input value={form.primary_contact_email} onChange={e => setForm({ ...form, primary_contact_email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.primary_contact_phone} onChange={e => setForm({ ...form, primary_contact_phone: e.target.value })} /></div>
              <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
              <Button className="w-full" onClick={create}>Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {clients.length === 0 && <p className="text-muted-foreground col-span-full">No clients yet.</p>}
        {clients.map(c => (
          <Card key={c.id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-lg">
                <span>{c.name}</span>
                <Badge variant="outline">{c.status || 'active'}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              {c.industry && <div>Industry: {c.industry}</div>}
              {c.primary_contact_name && <div>Contact: {c.primary_contact_name}</div>}
              {c.primary_contact_email && <div>Email: {c.primary_contact_email}</div>}
              {c.primary_contact_phone && <div>Phone: {c.primary_contact_phone}</div>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

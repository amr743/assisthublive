import { useState, useEffect } from 'react';
import { Calendar, Clock, Users, Send, Plus, Trash2, Eye } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface Team {
  id: string;
  name: string;
}

interface TeamMember {
  user_id: string;
  name: string;
  crm_name: string | null;
}

interface AuxSlot {
  type: string;
  start: string;
  end: string;
}

interface MemberSchedule {
  user_id: string;
  name: string;
  crm_name: string | null;
  shift_start: string;
  shift_end: string;
  aux_schedule: AuxSlot[];
}

interface PublishedSchedule {
  id: string;
  user_id: string;
  shift_date: string;
  shift_start: string;
  shift_end: string;
  aux_schedule: AuxSlot[];
  userName?: string;
  crmName?: string | null;
}

const AUX_TYPES = [
  { value: 'break_15', label: 'Break (15 min)' },
  { value: 'lunch_60', label: 'Lunch (60 min)' },
  { value: 'lunch_30', label: 'Lunch (30 min)' },
  { value: 'coaching', label: 'Coaching' },
  { value: 'training', label: 'Training' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'admin_task', label: 'Admin Task' },
];

export function ShiftScheduleManager() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [scheduleDate, setScheduleDate] = useState(new Date().toISOString().split('T')[0]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [schedules, setSchedules] = useState<MemberSchedule[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [scheduleTab, setScheduleTab] = useState('create');

  // View published
  const [viewDate, setViewDate] = useState(new Date().toISOString().split('T')[0]);
  const [viewTeam, setViewTeam] = useState('');
  const [publishedSchedules, setPublishedSchedules] = useState<PublishedSchedule[]>([]);
  const [viewDetailSchedule, setViewDetailSchedule] = useState<PublishedSchedule | null>(null);

  useEffect(() => {
    fetchTeams();
  }, []);

  useEffect(() => {
    if (selectedTeam) fetchTeamMembers();
  }, [selectedTeam]);

  useEffect(() => {
    if (viewTeam && viewDate) fetchPublishedSchedules();
  }, [viewTeam, viewDate]);

  const fetchTeams = async () => {
    const { data } = await supabase.from('teams').select('id, name').order('name');
    if (data) {
      setTeams(data);
      if (data.length > 0) {
        setSelectedTeam(data[0].id);
        setViewTeam(data[0].id);
      }
    }
  };

  const fetchTeamMembers = async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .eq('team_id', selectedTeam)
      .eq('is_active', true)
      .order('name');

    if (data) {
      setMembers(data);
      setSchedules(data.map(m => ({
        user_id: m.user_id,
        name: m.name,
        crm_name: m.crm_name,
        shift_start: '08:00',
        shift_end: '17:00',
        aux_schedule: [],
      })));
    }
    setIsLoading(false);
  };

  const fetchPublishedSchedules = async () => {
    const { data: teamMembers } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .eq('team_id', viewTeam)
      .eq('is_active', true);

    if (!teamMembers) return;
    const userIds = teamMembers.map(m => m.user_id);

    const { data } = await supabase
      .from('shift_schedules')
      .select('*')
      .eq('shift_date', viewDate)
      .in('user_id', userIds);

    if (data) {
      const nameMap = new Map(teamMembers.map(m => [m.user_id, m]));
      setPublishedSchedules(data.map(s => ({
        ...s,
        aux_schedule: (s as any).aux_schedule || [],
        userName: nameMap.get(s.user_id)?.name || 'Unknown',
        crmName: nameMap.get(s.user_id)?.crm_name,
      })));
    }
  };

  const updateSchedule = (userId: string, field: keyof MemberSchedule, value: any) => {
    setSchedules(prev => prev.map(s => s.user_id === userId ? { ...s, [field]: value } : s));
  };

  const addAuxSlot = (userId: string) => {
    setSchedules(prev => prev.map(s => {
      if (s.user_id !== userId) return s;
      return { ...s, aux_schedule: [...s.aux_schedule, { type: 'break_15', start: '10:00', end: '10:15' }] };
    }));
  };

  const removeAuxSlot = (userId: string, index: number) => {
    setSchedules(prev => prev.map(s => {
      if (s.user_id !== userId) return s;
      return { ...s, aux_schedule: s.aux_schedule.filter((_, i) => i !== index) };
    }));
  };

  const updateAuxSlot = (userId: string, index: number, field: keyof AuxSlot, value: string) => {
    setSchedules(prev => prev.map(s => {
      if (s.user_id !== userId) return s;
      const updated = [...s.aux_schedule];
      updated[index] = { ...updated[index], [field]: value };
      return { ...s, aux_schedule: updated };
    }));
  };

  const applyDefaultToAll = () => {
    setSchedules(prev => prev.map(s => ({
      ...s,
      shift_start: '08:00',
      shift_end: '17:00',
      aux_schedule: [
        { type: 'break_15', start: '10:00', end: '10:15' },
        { type: 'lunch_60', start: '12:00', end: '13:00' },
        { type: 'break_15', start: '15:00', end: '15:15' },
      ],
    })));
    toast.info('Default schedule applied to all members');
  };

  const handlePublish = async () => {
    if (!scheduleDate || schedules.length === 0) return;

    setIsPublishing(true);
    try {
      const rows = schedules.map(s => ({
        user_id: s.user_id,
        shift_date: scheduleDate,
        shift_start: s.shift_start,
        shift_end: s.shift_end,
        aux_schedule: s.aux_schedule,
        created_by: user?.id,
      }));

      // Delete existing schedules for this date and these users
      const userIds = schedules.map(s => s.user_id);
      await supabase
        .from('shift_schedules')
        .delete()
        .eq('shift_date', scheduleDate)
        .in('user_id', userIds);

      const { error } = await supabase
        .from('shift_schedules')
        .insert(rows as any);

      if (error) throw error;

      // Audit log
      await supabase.from('admin_audit_log').insert({
        admin_id: user!.id,
        action_type: 'publish_shift_schedule',
        target_type: 'shift_schedules',
        target_details: { team_id: selectedTeam, date: scheduleDate, member_count: schedules.length },
      });

      toast.success(`Schedule published for ${schedules.length} members on ${scheduleDate}`);
    } catch (err: any) {
      console.error('Publish error:', err);
      toast.error(err.message || 'Failed to publish schedule');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Shift Schedule Management
        </CardTitle>
        <CardDescription>Create and publish shift schedules with AUX slots for team members</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={scheduleTab} onValueChange={setScheduleTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="create">Create Schedule</TabsTrigger>
            <TabsTrigger value="view">View Published</TabsTrigger>
          </TabsList>

          <TabsContent value="create" className="space-y-4">
            {/* Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Team</Label>
                <Select value={selectedTeam} onValueChange={setSelectedTeam}>
                  <SelectTrigger><SelectValue placeholder="Select team" /></SelectTrigger>
                  <SelectContent>
                    {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Schedule Date</Label>
                <Input type="date" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} />
              </div>
              <div className="flex items-end gap-2">
                <Button variant="outline" onClick={applyDefaultToAll} className="flex-1">
                  Apply Default to All
                </Button>
              </div>
            </div>

            {/* Members Schedule */}
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading team members...</div>
            ) : schedules.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>No team members found</p>
              </div>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="space-y-4">
                  {schedules.map(schedule => (
                    <Card key={schedule.user_id} className="border">
                      <CardContent className="pt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{schedule.name}</p>
                            <p className="text-xs text-muted-foreground">{schedule.crm_name || 'No CRM Name'}</p>
                          </div>
                          <Badge variant="secondary">
                            <Clock className="h-3 w-3 mr-1" />
                            {schedule.shift_start} - {schedule.shift_end}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Shift Start</Label>
                            <Input
                              type="time"
                              value={schedule.shift_start}
                              onChange={e => updateSchedule(schedule.user_id, 'shift_start', e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Shift End</Label>
                            <Input
                              type="time"
                              value={schedule.shift_end}
                              onChange={e => updateSchedule(schedule.user_id, 'shift_end', e.target.value)}
                            />
                          </div>
                        </div>

                        {/* AUX Slots */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">Required AUX Slots</Label>
                            <Button variant="ghost" size="sm" onClick={() => addAuxSlot(schedule.user_id)}>
                              <Plus className="h-3 w-3 mr-1" /> Add AUX
                            </Button>
                          </div>
                          {schedule.aux_schedule.map((aux, idx) => (
                            <div key={idx} className="flex items-center gap-2 p-2 bg-muted/50 rounded">
                              <Select value={aux.type} onValueChange={v => updateAuxSlot(schedule.user_id, idx, 'type', v)}>
                                <SelectTrigger className="w-[160px] h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {AUX_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                                </SelectContent>
                              </Select>
                              <Input type="time" value={aux.start} onChange={e => updateAuxSlot(schedule.user_id, idx, 'start', e.target.value)} className="w-[110px] h-8 text-xs" />
                              <span className="text-xs text-muted-foreground">to</span>
                              <Input type="time" value={aux.end} onChange={e => updateAuxSlot(schedule.user_id, idx, 'end', e.target.value)} className="w-[110px] h-8 text-xs" />
                              <Button variant="ghost" size="sm" onClick={() => removeAuxSlot(schedule.user_id, idx)} className="h-8 w-8 p-0">
                                <Trash2 className="h-3 w-3 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}

            {/* Publish Button */}
            <div className="flex justify-end">
              <Button onClick={handlePublish} disabled={isPublishing || schedules.length === 0} className="gap-2">
                <Send className="h-4 w-4" />
                {isPublishing ? 'Publishing...' : `Publish to Team (${schedules.length} members)`}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="view" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Team</Label>
                <Select value={viewTeam} onValueChange={setViewTeam}>
                  <SelectTrigger><SelectValue placeholder="Select team" /></SelectTrigger>
                  <SelectContent>
                    {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={viewDate} onChange={e => setViewDate(e.target.value)} />
              </div>
            </div>

            {publishedSchedules.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>No published schedules for this date</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>CRM Name</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead>AUX Slots</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {publishedSchedules.map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.userName}</TableCell>
                      <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{s.crmName || '-'}</code></TableCell>
                      <TableCell>
                        <Badge variant="outline">{s.shift_start} - {s.shift_end}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{s.aux_schedule?.length || 0} slots</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setViewDetailSchedule(s)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {/* Detail Dialog */}
            <Dialog open={!!viewDetailSchedule} onOpenChange={open => !open && setViewDetailSchedule(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Schedule Details — {viewDetailSchedule?.userName}</DialogTitle>
                  <DialogDescription>Shift and AUX breakdown for {viewDetailSchedule?.shift_date}</DialogDescription>
                </DialogHeader>
                {viewDetailSchedule && (
                  <div className="space-y-4 py-2">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Shift Start</p>
                        <p className="font-medium">{viewDetailSchedule.shift_start}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Shift End</p>
                        <p className="font-medium">{viewDetailSchedule.shift_end}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Required AUX Slots</p>
                      {viewDetailSchedule.aux_schedule?.length > 0 ? (
                        <div className="space-y-2">
                          {viewDetailSchedule.aux_schedule.map((aux, i) => (
                            <div key={i} className="flex items-center gap-3 p-2 border rounded text-sm">
                              <Badge variant="outline">{AUX_TYPES.find(t => t.value === aux.type)?.label || aux.type}</Badge>
                              <span>{aux.start} — {aux.end}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No AUX slots defined</p>
                      )}
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

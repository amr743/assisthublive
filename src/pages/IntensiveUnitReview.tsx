import { useState, useEffect, useCallback } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths, getDay, startOfWeek, endOfWeek } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Trash2, Bot, Loader2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface IURSlot {
  id: string;
  user_id: string;
  slot_date: string;
  slot_time: string;
  unit_number: number;
  created_at: string;
}

interface IURBooking {
  id: string;
  slot_id: string;
  customer_id: string;
  booked_by: string;
  week_number: number;
  created_at: string;
  customer?: { name: string; student_id: string; iur_unit: string | null };
}

const UNITS = Array.from({ length: 18 }, (_, i) => i + 1);
const TIME_SLOTS = [
  '08:00', '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00',
];

const UNIT_COLORS: Record<number, string> = {
  1: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  2: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  3: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  4: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  5: 'bg-lime-100 text-lime-800 dark:bg-lime-900/30 dark:text-lime-300',
  6: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  7: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  8: 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300',
  9: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300',
  10: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  11: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  12: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300',
  13: 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300',
  14: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  15: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/30 dark:text-fuchsia-300',
  16: 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300',
  17: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300',
  18: 'bg-stone-100 text-stone-800 dark:bg-stone-900/30 dark:text-stone-300',
};

export default function IntensiveUnitReview() {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [slots, setSlots] = useState<IURSlot[]>([]);
  const [bookings, setBookings] = useState<IURBooking[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isAddSlotOpen, setIsAddSlotOpen] = useState(false);
  const [newSlotTime, setNewSlotTime] = useState('09:00');
  const [newSlotUnit, setNewSlotUnit] = useState('1');
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const loadData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const startStr = format(monthStart, 'yyyy-MM-dd');
      const endStr = format(monthEnd, 'yyyy-MM-dd');

      const [slotsRes, bookingsRes] = await Promise.all([
        supabase.from('iur_slots').select('*').eq('user_id', user.id).gte('slot_date', startStr).lte('slot_date', endStr).order('slot_date').order('slot_time'),
        supabase.from('iur_bookings').select('*, customer:customers(name, student_id, iur_unit)').eq('booked_by', user.id),
      ]);

      if (slotsRes.data) setSlots(slotsRes.data as IURSlot[]);
      if (bookingsRes.data) setBookings(bookingsRes.data as any[]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [user, monthStart, monthEnd]);

  useEffect(() => { loadData(); }, [loadData]);

  const getSlotsForDate = (dateStr: string) => slots.filter(s => s.slot_date === dateStr);
  const getBookingsForSlot = (slotId: string) => bookings.filter(b => b.slot_id === slotId);

  const handleAddSlot = async () => {
    if (!user || !selectedDate) return;
    try {
      const { error } = await supabase.from('iur_slots').insert({
        user_id: user.id,
        slot_date: selectedDate,
        slot_time: newSlotTime,
        unit_number: parseInt(newSlotUnit),
      });
      if (error) throw error;
      toast({ title: 'Slot created', description: `Unit ${newSlotUnit} at ${newSlotTime}` });
      setIsAddSlotOpen(false);
      loadData();
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    try {
      const { error } = await supabase.from('iur_slots').delete().eq('id', slotId);
      if (error) throw error;
      toast({ title: 'Slot deleted' });
      loadData();
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
  };

  const handleAIGenerate = async () => {
    if (!user || !aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-iur-slots', {
        body: { prompt: aiPrompt, month: format(currentMonth, 'yyyy-MM'), userId: user.id },
      });
      if (error) throw error;
      if (data?.slots?.length) {
        const inserts = data.slots.map((s: any) => ({
          user_id: user.id,
          slot_date: s.date,
          slot_time: s.time,
          unit_number: s.unit,
        }));
        const { error: insertErr } = await supabase.from('iur_slots').insert(inserts);
        if (insertErr) throw insertErr;
        toast({ title: 'AI slots generated', description: `${inserts.length} slots created` });
        loadData();
      } else {
        toast({ title: 'No slots generated', description: 'Try a more specific prompt' });
      }
    } catch (e: any) {
      toast({ title: 'AI Generation Error', description: e.message, variant: 'destructive' });
    } finally {
      setAiLoading(false);
      setIsAIOpen(false);
      setAiPrompt('');
    }
  };

  const selectedDateSlots = selectedDate ? getSlotsForDate(selectedDate) : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Intensive Unit Review</h1>
          <p className="text-muted-foreground">Manage IUR availability slots and bookings</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isAIOpen} onOpenChange={setIsAIOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Bot className="h-4 w-4" />
                AI Slot Generator
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>AI Slot Generator</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Describe your scheduling needs and the AI will generate slots for {format(currentMonth, 'MMMM yyyy')}.
                </p>
                <Textarea
                  placeholder="e.g., Create Unit 5 slots every Monday and Wednesday at 10am and 2pm for the whole month. Add Unit 12 slots on Fridays at 3pm."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  rows={4}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAIOpen(false)}>Cancel</Button>
                <Button onClick={handleAIGenerate} disabled={aiLoading || !aiPrompt.trim()} className="gap-2">
                  {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
                  Generate Slots
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5" />
                {format(currentMonth, 'MMMM yyyy')}
              </CardTitle>
              <div className="flex gap-1">
                <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-2">{d}</div>
              ))}
              {calendarDays.map(day => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const daySlots = getSlotsForDate(dateStr);
                const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                const isSelected = selectedDate === dateStr;
                const isToday = dateStr === format(new Date(), 'yyyy-MM-dd');

                return (
                  <button
                    key={dateStr}
                    onClick={() => setSelectedDate(dateStr)}
                    className={cn(
                      'min-h-[80px] p-1 rounded-lg border text-left transition-all',
                      !isCurrentMonth && 'opacity-30',
                      isSelected && 'ring-2 ring-primary border-primary',
                      isToday && !isSelected && 'border-primary/50',
                      'hover:bg-accent/50'
                    )}
                  >
                    <div className={cn('text-xs font-medium mb-1', isToday && 'text-primary font-bold')}>
                      {format(day, 'd')}
                    </div>
                    <div className="space-y-0.5">
                      {daySlots.slice(0, 3).map(slot => (
                        <div key={slot.id} className={cn('text-[10px] px-1 rounded truncate', UNIT_COLORS[slot.unit_number])}>
                          U{slot.unit_number} {slot.slot_time.slice(0, 5)}
                        </div>
                      ))}
                      {daySlots.length > 3 && (
                        <div className="text-[10px] text-muted-foreground">+{daySlots.length - 3} more</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Day Detail */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                {selectedDate ? format(new Date(selectedDate + 'T00:00:00'), 'EEEE, MMM d') : 'Select a date'}
              </CardTitle>
              {selectedDate && (
                <Dialog open={isAddSlotOpen} onOpenChange={setIsAddSlotOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-1">
                      <Plus className="h-3 w-3" />
                      Add Slot
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Slot — {selectedDate && format(new Date(selectedDate + 'T00:00:00'), 'MMM d, yyyy')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium">Time</label>
                        <Select value={newSlotTime} onValueChange={setNewSlotTime}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-sm font-medium">Unit</label>
                        <Select value={newSlotUnit} onValueChange={setNewSlotUnit}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {UNITS.map(u => <SelectItem key={u} value={String(u)}>Unit {u}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddSlotOpen(false)}>Cancel</Button>
                      <Button onClick={handleAddSlot}>Create Slot</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!selectedDate ? (
              <p className="text-sm text-muted-foreground text-center py-8">Click a date on the calendar to view or add slots</p>
            ) : selectedDateSlots.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No slots for this date</p>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="space-y-3">
                  {selectedDateSlots.map(slot => {
                    const slotBookings = getBookingsForSlot(slot.id);
                    return (
                      <div key={slot.id} className={cn('rounded-lg border p-3 space-y-2', UNIT_COLORS[slot.unit_number])}>
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-sm">Unit {slot.unit_number}</span>
                            <span className="text-xs ml-2">{slot.slot_time.slice(0, 5)}</span>
                          </div>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDeleteSlot(slot.id)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                        {slotBookings.length > 0 && (
                          <div className="space-y-1">
                            {slotBookings.map(b => (
                              <div key={b.id} className="flex items-center gap-2 text-xs bg-background/80 rounded px-2 py-1.5 border border-primary/20">
                                <Users className="h-3 w-3 text-primary" />
                                <div className="flex-1 min-w-0">
                                  <span className="font-medium">{b.customer?.name || 'Unknown'}</span>
                                  {b.customer?.student_id && (
                                    <span className="text-muted-foreground ml-1">({b.customer.student_id})</span>
                                  )}
                                </div>
                                <Badge variant="outline" className="text-[10px] shrink-0">W{b.week_number}</Badge>
                              </div>
                            ))}
                          </div>
                        )}
                        {slotBookings.length === 0 && (
                          <p className="text-[10px] opacity-60">No bookings yet</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Unit Legend */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Unit Legend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {UNITS.map(u => (
              <Badge key={u} className={cn('text-xs', UNIT_COLORS[u])}>Unit {u}</Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

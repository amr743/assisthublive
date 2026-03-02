import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X, Plus, Repeat, Snowflake, Save, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface FixedScheduleCalendarProps {
  customerId: string;
  freezeMonths?: string[];
}

interface ClassEntry {
  date: string;
  time: string;
  label: string;
  isRecurring?: boolean;
}

interface RecurringRule {
  day: string;
  startTime: string;
  endTime: string;
}

interface FixedScheduleData {
  recurringRules: RecurringRule[];
  manualClasses: ClassEntry[];
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const JS_DAY_TO_WEEKDAY: Record<number, string> = {
  0: 'Sunday', 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday',
  4: 'Thursday', 5: 'Friday', 6: 'Saturday',
};

const TIME_OPTIONS = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30', '21:00',
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

function formatDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function FixedScheduleCalendar({ customerId, freezeMonths = [] }: FixedScheduleCalendarProps) {
  const [hasFixedSchedule, setHasFixedSchedule] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [manualClasses, setManualClasses] = useState<ClassEntry[]>([]);
  const [bookingDay, setBookingDay] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedEndTime, setSelectedEndTime] = useState('');

  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [newRuleDay, setNewRuleDay] = useState('');
  const [newRuleStart, setNewRuleStart] = useState('');
  const [newRuleEnd, setNewRuleEnd] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await supabase
          .from('customers')
          .select('has_fixed_schedule, fixed_schedule_data')
          .eq('id', customerId)
          .single();
        if (data) {
          setHasFixedSchedule(data.has_fixed_schedule ? 'yes' : 'no');
          const scheduleData = data.fixed_schedule_data as unknown as FixedScheduleData | null;
          if (scheduleData) {
            setRecurringRules(scheduleData.recurringRules || []);
            setManualClasses(scheduleData.manualClasses || []);
          }
        }
      } catch (error) {
        console.error('Load fixed schedule error:', error);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [customerId]);

  const handleToggle = async (value: string) => {
    setHasFixedSchedule(value);
    try {
      const { error } = await supabase
        .from('customers')
        .update({ has_fixed_schedule: value === 'yes' })
        .eq('id', customerId);
      if (error) throw error;
    } catch {
      toast.error('Failed to update fixed schedule status');
    }
  };

  const saveScheduleData = async () => {
    setIsSaving(true);
    try {
      const scheduleData: FixedScheduleData = { recurringRules, manualClasses };
      const { error } = await supabase
        .from('customers')
        .update({ fixed_schedule_data: scheduleData as any })
        .eq('id', customerId);
      if (error) throw error;
      setHasUnsavedChanges(false);
      toast.success('Schedule saved successfully');
    } catch (error) {
      console.error('Save schedule error:', error);
      toast.error('Failed to save schedule');
    } finally {
      setIsSaving(false);
    }
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);

  const recurringEntries = useMemo(() => {
    const entries: Record<string, ClassEntry> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const dayName = JS_DAY_TO_WEEKDAY[date.getDay()];
      const matchingRules = recurringRules.filter(r => r.day === dayName);
      if (matchingRules.length > 0) {
        const rule = matchingRules[0];
        const dateKey = formatDateKey(year, month, d);
        entries[dateKey] = {
          date: dateKey,
          time: rule.startTime,
          label: rule.endTime ? `${rule.startTime} – ${rule.endTime}` : rule.startTime,
          isRecurring: true,
        };
      }
    }
    return entries;
  }, [recurringRules, year, month, daysInMonth]);

  const classMap = useMemo(() => {
    const map: Record<string, ClassEntry> = { ...recurringEntries };
    manualClasses.forEach(c => { map[c.date] = c; });
    return map;
  }, [manualClasses, recurringEntries]);

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const handleBookClass = (dateKey: string) => {
    setBookingDay(dateKey);
    setSelectedTime('');
    setSelectedEndTime('');
  };

  const confirmBooking = () => {
    if (!bookingDay || !selectedTime) return;
    const entry: ClassEntry = {
      date: bookingDay,
      time: selectedTime,
      label: selectedEndTime ? `${selectedTime} – ${selectedEndTime}` : selectedTime,
    };
    setManualClasses(prev => [...prev.filter(c => c.date !== bookingDay), entry]);
    setBookingDay(null);
    setHasUnsavedChanges(true);
  };

  const removeClass = (dateKey: string) => {
    setManualClasses(prev => prev.filter(c => c.date !== dateKey));
    setHasUnsavedChanges(true);
  };

  const addRecurringRule = () => {
    if (!newRuleDay || !newRuleStart) return;
    if (recurringRules.some(r => r.day === newRuleDay)) {
      toast.error(`A recurring schedule for ${newRuleDay} already exists`);
      return;
    }
    setRecurringRules(prev => [...prev, { day: newRuleDay, startTime: newRuleStart, endTime: newRuleEnd }]);
    setNewRuleDay('');
    setNewRuleStart('');
    setNewRuleEnd('');
    setHasUnsavedChanges(true);
    toast.success(`Recurring schedule added for every ${newRuleDay}`);
  };

  const removeRecurringRule = (day: string) => {
    setRecurringRules(prev => prev.filter(r => r.day !== day));
    setHasUnsavedChanges(true);
  };

  const currentMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const isFrozen = freezeMonths.includes(currentMonthKey);
  const monthLabel = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const weeks: (number | null)[][] = [];
  let week: (number | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  if (isLoading) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Fixed Schedule
          </div>
          <div className="flex items-center gap-2">
            {hasFixedSchedule === 'yes' && hasUnsavedChanges && (
              <Button size="sm" className="h-8 gap-1" onClick={saveScheduleData} disabled={isSaving}>
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save
              </Button>
            )}
            <Select value={hasFixedSchedule} onValueChange={handleToggle}>
              <SelectTrigger className="w-24 h-8 text-sm">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yes">Yes</SelectItem>
                <SelectItem value="no">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardTitle>
      </CardHeader>

      {hasFixedSchedule === 'yes' && (
        <CardContent className="pt-0 space-y-4">
          {/* Recurring Schedule Section */}
          <div className="p-3 border rounded-lg bg-muted/30 space-y-3">
            <div className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold">Weekly Recurring Schedule</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Set a recurring day and time — it will auto-fill across the entire month.
            </p>

            {recurringRules.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {recurringRules.map(rule => (
                  <Badge key={rule.day} variant="secondary" className="gap-1 pl-2 pr-1 py-1">
                    <span className="text-xs font-medium">
                      {rule.day} • {rule.endTime ? `${rule.startTime} – ${rule.endTime}` : rule.startTime}
                    </span>
                    <button onClick={() => removeRecurringRule(rule.day)} className="ml-1 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2 flex-wrap">
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">Day</label>
                <Select value={newRuleDay} onValueChange={setNewRuleDay}>
                  <SelectTrigger className="h-8 w-[120px] text-xs">
                    <SelectValue placeholder="Select day" />
                  </SelectTrigger>
                  <SelectContent>
                    {WEEKDAYS.filter(d => !recurringRules.some(r => r.day === d)).map(d => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">Start</label>
                <Select value={newRuleStart} onValueChange={setNewRuleStart}>
                  <SelectTrigger className="h-8 w-[100px] text-xs">
                    <SelectValue placeholder="Start" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">End</label>
                <Select value={newRuleEnd} onValueChange={setNewRuleEnd}>
                  <SelectTrigger className="h-8 w-[100px] text-xs">
                    <SelectValue placeholder="End" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.filter(t => t > newRuleStart).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button size="sm" className="h-8 gap-1 text-xs" disabled={!newRuleDay || !newRuleStart} onClick={addRecurringRule}>
                <Plus className="h-3 w-3" />
                Add
              </Button>
            </div>
          </div>

          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={prevMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{monthLabel}</span>
              {isFrozen && (
                <Badge variant="secondary" className="gap-1 text-[10px]">
                  <Snowflake className="h-3 w-3 text-blue-500" />
                  Frozen
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Calendar grid */}
          <div className={`border rounded-lg overflow-hidden ${isFrozen ? 'opacity-40 pointer-events-none' : ''}`}>
            <div className="grid grid-cols-7 bg-muted/50 border-b">
              {WEEKDAYS.map(d => (
                <div key={d} className="text-[10px] font-medium text-muted-foreground text-center py-1.5 border-r last:border-r-0">
                  {d.slice(0, 3)}
                </div>
              ))}
            </div>

            {weeks.map((wk, wi) => (
              <div key={wi} className="grid grid-cols-7 border-b last:border-b-0">
                {wk.map((day, di) => {
                  const dateKey = day ? formatDateKey(year, month, day) : '';
                  const entry = day ? classMap[dateKey] : null;
                  const isToday = day && dateKey === formatDateKey(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

                  return (
                    <div
                      key={di}
                      className={`min-h-[60px] p-1 border-r last:border-r-0 text-xs ${!day ? 'bg-muted/20' : ''}`}
                    >
                      {day && (
                        <>
                          <span className={`inline-block w-5 h-5 text-center leading-5 rounded-full text-[11px] font-medium ${isToday ? 'bg-primary text-primary-foreground' : ''}`}>
                            {day}
                          </span>

                          {entry ? (
                            <div className="mt-0.5">
                              <div className={`flex items-center gap-0.5 rounded px-1 py-0.5 ${entry.isRecurring ? 'bg-accent/50 text-accent-foreground' : 'bg-primary/10 text-primary'}`}>
                                {entry.isRecurring && <Repeat className="h-2 w-2 shrink-0" />}
                                <Clock className="h-2.5 w-2.5 shrink-0" />
                                <span className="text-[9px] font-medium truncate">{entry.label}</span>
                                {!entry.isRecurring && (
                                  <button onClick={() => removeClass(dateKey)} className="ml-auto shrink-0 hover:text-destructive">
                                    <X className="h-2.5 w-2.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <Popover open={bookingDay === dateKey} onOpenChange={(open) => { if (!open) setBookingDay(null); }}>
                              <PopoverTrigger asChild>
                                <button className="mt-0.5 text-[9px] text-primary hover:underline" onClick={() => handleBookClass(dateKey)}>
                                  Book a class
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-56 p-3" align="start">
                                <div className="space-y-2">
                                  <p className="text-xs font-medium">Set class time</p>
                                  <div className="space-y-1">
                                    <label className="text-[10px] text-muted-foreground">Start</label>
                                    <Select value={selectedTime} onValueChange={setSelectedTime}>
                                      <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Start time" /></SelectTrigger>
                                      <SelectContent>{TIME_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                    </Select>
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[10px] text-muted-foreground">End</label>
                                    <Select value={selectedEndTime} onValueChange={setSelectedEndTime}>
                                      <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="End time" /></SelectTrigger>
                                      <SelectContent>{TIME_OPTIONS.filter(t => t > selectedTime).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                    </Select>
                                  </div>
                                  <Button size="sm" className="w-full h-7 text-xs" disabled={!selectedTime} onClick={confirmBooking}>Confirm</Button>
                                </div>
                              </PopoverContent>
                            </Popover>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Bottom save button */}
          {hasUnsavedChanges && (
            <div className="flex justify-end pt-2">
              <Button onClick={saveScheduleData} disabled={isSaving} className="gap-2">
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Schedule
              </Button>
            </div>
          )}
        </CardContent>
      )}

      {hasFixedSchedule === 'no' && (
        <CardContent className="pt-0">
          <p className="text-sm text-muted-foreground">This customer does not have a fixed class schedule.</p>
        </CardContent>
      )}
    </Card>
  );
}

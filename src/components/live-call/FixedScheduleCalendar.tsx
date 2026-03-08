import { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X, Plus, Repeat, Snowflake, Save, Loader2, CalendarOff } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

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

interface LeavePeriod {
  startDate: string;
  endDate: string;
  reason?: string;
}

interface FixedScheduleData {
  recurringRules: RecurringRule[];
  manualClasses: ClassEntry[];
  leavePeriods: LeavePeriod[];
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const JS_DAY_TO_WEEKDAY: Record<number, string> = {
  0: 'Sunday', 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday',
  4: 'Thursday', 5: 'Friday', 6: 'Saturday',
};

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  const m = i % 2 === 0 ? '00' : '30';
  return `${h}:${m}`;
});

function getEndTime(start: string): string {
  const [h, m] = start.split(':').map(Number);
  const total = h * 60 + m + 30;
  const eh = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const em = total % 60 === 0 ? '00' : '30';
  return `${eh}:${em}`;
}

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

function isDateInLeavePeriod(dateKey: string, leavePeriods: LeavePeriod[]): LeavePeriod | undefined {
  return leavePeriods.find(lp => dateKey >= lp.startDate && dateKey <= lp.endDate);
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

  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [newRuleDays, setNewRuleDays] = useState<string[]>([]);
  const [newRuleStart, setNewRuleStart] = useState('');

  // Leave periods state
  const [leavePeriods, setLeavePeriods] = useState<LeavePeriod[]>([]);
  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
  const [leaveStart, setLeaveStart] = useState<Date | undefined>();
  const [leaveEnd, setLeaveEnd] = useState<Date | undefined>();
  const [leaveReason, setLeaveReason] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data, error } = await supabase
          .from('customers')
          .select('has_fixed_schedule, fixed_schedule_data')
          .eq('id', customerId)
          .single();

        if (error) throw error;

        if (data) {
          setHasFixedSchedule(data.has_fixed_schedule ? 'yes' : 'no');
          const scheduleData = data.fixed_schedule_data as unknown as FixedScheduleData | null;
          setRecurringRules(scheduleData?.recurringRules || []);
          setManualClasses(scheduleData?.manualClasses || []);
          setLeavePeriods(scheduleData?.leavePeriods || []);
          setHasUnsavedChanges(false);
        }
      } catch (error) {
        console.error('Load fixed schedule error:', error);
        toast.error('Failed to load fixed schedule');
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [customerId]);

  const handleToggle = (value: string) => {
    setHasFixedSchedule(value);
    setHasUnsavedChanges(true);
  };

  const saveScheduleData = async () => {
    setIsSaving(true);
    try {
      const scheduleData: FixedScheduleData = { recurringRules, manualClasses, leavePeriods };
      const { error } = await supabase
        .from('customers')
        .update({
          has_fixed_schedule: hasFixedSchedule === 'yes',
          fixed_schedule_data: scheduleData as any,
        })
        .eq('id', customerId);

      if (error) throw error;

      setHasUnsavedChanges(false);
      toast.success('Fixed schedule updates saved');
    } catch (error) {
      console.error('Save schedule error:', error);
      toast.error('Failed to save fixed schedule updates');
    } finally {
      setIsSaving(false);
    }
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);

  const recurringEntries = useMemo(() => {
    const entries: Record<string, ClassEntry[]> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const dayName = JS_DAY_TO_WEEKDAY[date.getDay()];
      const matchingRules = recurringRules.filter(r => r.day === dayName);
      if (matchingRules.length > 0) {
        const dateKey = formatDateKey(year, month, d);
        entries[dateKey] = matchingRules.map(rule => {
          const end = getEndTime(rule.startTime);
          return {
            date: dateKey,
            time: rule.startTime,
            label: `${rule.startTime} – ${end}`,
            isRecurring: true,
          };
        });
      }
    }
    return entries;
  }, [recurringRules, year, month, daysInMonth]);

  const classMap = useMemo(() => {
    const map: Record<string, ClassEntry[]> = {};
    // Add recurring entries — skip dates on leave
    Object.entries(recurringEntries).forEach(([date, entries]) => {
      if (!isDateInLeavePeriod(date, leavePeriods)) {
        map[date] = [...(map[date] || []), ...entries];
      }
    });
    // Append manual classes — also skip dates on leave
    manualClasses.forEach(c => {
      if (!isDateInLeavePeriod(c.date, leavePeriods)) {
        map[c.date] = [...(map[c.date] || []), c];
      }
    });
    return map;
  }, [manualClasses, recurringEntries, leavePeriods]);

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const handleBookClass = (dateKey: string) => {
    setBookingDay(dateKey);
    setSelectedTime('');
  };

  const confirmBooking = () => {
    if (!bookingDay || !selectedTime) return;
    const end = getEndTime(selectedTime);
    const entry: ClassEntry = {
      date: bookingDay,
      time: selectedTime,
      label: `${selectedTime} – ${end}`,
    };
    setManualClasses(prev => [...prev, entry]);
    setBookingDay(null);
    setHasUnsavedChanges(true);
  };

  const removeClass = (dateKey: string, time: string) => {
    setManualClasses(prev => prev.filter(c => !(c.date === dateKey && c.time === time)));
    setHasUnsavedChanges(true);
  };

  const toggleNewRuleDay = (day: string) => {
    setNewRuleDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const addRecurringRule = () => {
    if (newRuleDays.length === 0 || !newRuleStart) return;
    const end = getEndTime(newRuleStart);
    const added: string[] = [];
    const skipped: string[] = [];

    setRecurringRules(prev => {
      const next = [...prev];
      for (const day of newRuleDays) {
        if (next.some(r => r.day === day && r.startTime === newRuleStart)) {
          skipped.push(day);
        } else {
          next.push({ day, startTime: newRuleStart, endTime: end });
          added.push(day);
        }
      }
      return next;
    });

    if (added.length > 0) {
      toast.success(`Recurring schedule added for ${added.join(', ')}`);
    }
    if (skipped.length > 0) {
      toast.error(`Same time already exists for ${skipped.join(', ')}`);
    }

    setNewRuleDays([]);
    setNewRuleStart('');
    setHasUnsavedChanges(true);
  };

  const removeRecurringRule = (day: string, startTime: string) => {
    setRecurringRules(prev => prev.filter(r => !(r.day === day && r.startTime === startTime)));
    setHasUnsavedChanges(true);
  };

  // Leave period handlers
  const addLeavePeriod = () => {
    if (!leaveStart || !leaveEnd) return;
    if (leaveEnd < leaveStart) {
      toast.error('End date must be after start date');
      return;
    }
    const newLeave: LeavePeriod = {
      startDate: format(leaveStart, 'yyyy-MM-dd'),
      endDate: format(leaveEnd, 'yyyy-MM-dd'),
      reason: leaveReason.trim() || undefined,
    };
    setLeavePeriods(prev => [...prev, newLeave]);
    setLeaveStart(undefined);
    setLeaveEnd(undefined);
    setLeaveReason('');
    setIsLeaveDialogOpen(false);
    setHasUnsavedChanges(true);
    toast.success('Leave period added');
  };

  const removeLeavePeriod = (index: number) => {
    setLeavePeriods(prev => prev.filter((_, i) => i !== index));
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

  const availableDays = WEEKDAYS;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Fixed Schedule
          </div>
          <div className="flex items-center gap-2">
            {hasFixedSchedule === 'yes' && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1 text-xs"
                onClick={() => setIsLeaveDialogOpen(true)}
              >
                <CalendarOff className="h-3.5 w-3.5" />
                Ask for Leave
              </Button>
            )}
            <Button
              size="sm"
              className="h-8 gap-1"
              onClick={saveScheduleData}
              disabled={isSaving || !hasUnsavedChanges || !hasFixedSchedule}
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Schedule
            </Button>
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
              Select days and a start time — each class is 30 minutes. It will auto-fill across the entire month.
            </p>

            {recurringRules.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {recurringRules.map((rule, idx) => (
                  <Badge key={`${rule.day}-${rule.startTime}-${idx}`} variant="secondary" className="gap-1 pl-2 pr-1 py-1">
                    <span className="text-xs font-medium">
                      {rule.day} • {rule.startTime} – {getEndTime(rule.startTime)}
                    </span>
                    <button onClick={() => removeRecurringRule(rule.day, rule.startTime)} className="ml-1 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">Days</label>
                <div className="flex flex-wrap gap-2">
                  {availableDays.map(day => (
                    <label key={day} className="flex items-center gap-1.5 cursor-pointer">
                      <Checkbox
                        checked={newRuleDays.includes(day)}
                        onCheckedChange={() => toggleNewRuleDay(day)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="text-xs">{day.slice(0, 3)}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-end gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Start Time</label>
                  <Select value={newRuleStart} onValueChange={setNewRuleStart}>
                    <SelectTrigger className="h-8 w-[110px] text-xs">
                      <SelectValue placeholder="Start" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {newRuleStart && (
                  <span className="text-xs text-muted-foreground pb-1.5">→ {getEndTime(newRuleStart)}</span>
                )}
                <Button size="sm" className="h-8 gap-1 text-xs" disabled={newRuleDays.length === 0 || !newRuleStart} onClick={addRecurringRule}>
                  <Plus className="h-3 w-3" />
                  Add
                </Button>
              </div>
            </div>
          </div>

          {/* Leave Periods Section */}
          {leavePeriods.length > 0 && (
            <div className="p-3 border rounded-lg bg-destructive/5 space-y-3">
              <div className="flex items-center gap-2">
                <CalendarOff className="h-4 w-4 text-destructive" />
                <p className="text-sm font-semibold">Leave Periods</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {leavePeriods.map((lp, idx) => (
                  <Badge key={idx} variant="outline" className="gap-1 pl-2 pr-1 py-1 border-destructive/30 text-destructive">
                    <span className="text-xs font-medium">
                      {lp.startDate} → {lp.endDate}
                      {lp.reason && ` (${lp.reason})`}
                    </span>
                    <button onClick={() => removeLeavePeriod(idx)} className="ml-1 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}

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
                  const onLeave = day ? isDateInLeavePeriod(dateKey, leavePeriods) : undefined;
                  const entries = day && !onLeave ? (classMap[dateKey] || []) : [];
                  const isToday = day && dateKey === formatDateKey(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

                  return (
                    <div
                      key={di}
                      className={cn(
                        'min-h-[60px] p-1 border-r last:border-r-0 text-xs',
                        !day && 'bg-muted/20',
                        onLeave && 'bg-destructive/5'
                      )}
                    >
                      {day && (
                        <>
                          <span className={cn(
                            'inline-block w-5 h-5 text-center leading-5 rounded-full text-[11px] font-medium',
                            isToday && 'bg-primary text-primary-foreground'
                          )}>
                            {day}
                          </span>

                          {onLeave ? (
                            <div className="mt-0.5">
                              <Badge variant="outline" className="text-[8px] px-1 py-0 border-destructive/30 text-destructive gap-0.5">
                                <CalendarOff className="h-2 w-2" />
                                Leave
                              </Badge>
                            </div>
                          ) : (
                            <>
                              {entries.map((entry, ei) => (
                                <div key={ei} className="mt-0.5">
                                  <div className={`flex items-center gap-0.5 rounded px-1 py-0.5 ${entry.isRecurring ? 'bg-accent/50 text-accent-foreground' : 'bg-primary/10 text-primary'}`}>
                                    {entry.isRecurring && <Repeat className="h-2 w-2 shrink-0" />}
                                    <Clock className="h-2.5 w-2.5 shrink-0" />
                                    <span className="text-[9px] font-medium truncate">{entry.label}</span>
                                    {!entry.isRecurring && (
                                      <button onClick={() => removeClass(dateKey, entry.time)} className="ml-auto shrink-0 hover:text-destructive">
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}

                              <Popover open={bookingDay === dateKey} onOpenChange={(open) => { if (!open) setBookingDay(null); }}>
                                <PopoverTrigger asChild>
                                  <button className="mt-0.5 text-[9px] text-primary hover:underline" onClick={() => handleBookClass(dateKey)}>
                                    + Add slot
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent className="w-52 p-3" align="start">
                                  <div className="space-y-2">
                                    <p className="text-xs font-medium">Set class time (30 min)</p>
                                    <Select value={selectedTime} onValueChange={setSelectedTime}>
                                      <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Start time" /></SelectTrigger>
                                      <SelectContent>{TIME_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                    </Select>
                                    {selectedTime && (
                                      <p className="text-[10px] text-muted-foreground">{selectedTime} → {getEndTime(selectedTime)}</p>
                                    )}
                                    <Button size="sm" className="w-full h-7 text-xs" disabled={!selectedTime} onClick={confirmBooking}>Confirm</Button>
                                  </div>
                                </PopoverContent>
                              </Popover>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </CardContent>
      )}

      {hasFixedSchedule === 'no' && (
        <CardContent className="pt-0">
          <p className="text-sm text-muted-foreground">This customer does not have a fixed class schedule.</p>
        </CardContent>
      )}

      {/* Ask for Leave Dialog */}
      <Dialog open={isLeaveDialogOpen} onOpenChange={setIsLeaveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarOff className="h-5 w-5 text-destructive" />
              Ask for Leave
            </DialogTitle>
            <DialogDescription>
              Select a date range when the student will not attend classes. Classes on these days will be removed from the schedule.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Start Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left text-xs h-9',
                        !leaveStart && 'text-muted-foreground'
                      )}
                    >
                      <CalendarDays className="h-3.5 w-3.5 mr-1.5" />
                      {leaveStart ? format(leaveStart, 'MMM d, yyyy') : 'Pick start'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={leaveStart}
                      onSelect={setLeaveStart}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">End Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left text-xs h-9',
                        !leaveEnd && 'text-muted-foreground'
                      )}
                    >
                      <CalendarDays className="h-3.5 w-3.5 mr-1.5" />
                      {leaveEnd ? format(leaveEnd, 'MMM d, yyyy') : 'Pick end'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={leaveEnd}
                      onSelect={setLeaveEnd}
                      disabled={(date) => leaveStart ? date < leaveStart : false}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Reason (optional)</label>
              <Input
                placeholder="e.g. Family vacation, exams..."
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setIsLeaveDialogOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={addLeavePeriod} disabled={!leaveStart || !leaveEnd} className="gap-1">
              <CalendarOff className="h-3.5 w-3.5" />
              Add Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

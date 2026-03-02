import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface FixedScheduleCalendarProps {
  customerId: string;
}

interface ClassEntry {
  date: string; // YYYY-MM-DD
  time: string;
  label: string;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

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
  return day === 0 ? 6 : day - 1; // Monday=0
}

function formatDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function FixedScheduleCalendar({ customerId }: FixedScheduleCalendarProps) {
  const [hasFixedSchedule, setHasFixedSchedule] = useState<string>('');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [classes, setClasses] = useState<ClassEntry[]>([]);
  const [bookingDay, setBookingDay] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedEndTime, setSelectedEndTime] = useState('');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);

  const classMap = useMemo(() => {
    const map: Record<string, ClassEntry> = {};
    classes.forEach(c => { map[c.date] = c; });
    return map;
  }, [classes]);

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
    setClasses(prev => [...prev.filter(c => c.date !== bookingDay), entry]);
    setBookingDay(null);
  };

  const removeClass = (dateKey: string) => {
    setClasses(prev => prev.filter(c => c.date !== dateKey));
  };

  const monthLabel = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Build calendar grid rows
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

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Fixed Schedule
          </div>
          <Select value={hasFixedSchedule} onValueChange={setHasFixedSchedule}>
            <SelectTrigger className="w-24 h-8 text-sm">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="yes">Yes</SelectItem>
              <SelectItem value="no">No</SelectItem>
            </SelectContent>
          </Select>
        </CardTitle>
      </CardHeader>

      {hasFixedSchedule === 'yes' && (
        <CardContent className="pt-0">
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-3">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={prevMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-semibold">{monthLabel}</span>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Calendar grid */}
          <div className="border rounded-lg overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-7 bg-muted/50 border-b">
              {WEEKDAYS.map(d => (
                <div key={d} className="text-[10px] font-medium text-muted-foreground text-center py-1.5 border-r last:border-r-0">
                  {d.slice(0, 3)}
                </div>
              ))}
            </div>

            {/* Weeks */}
            {weeks.map((week, wi) => (
              <div key={wi} className="grid grid-cols-7 border-b last:border-b-0">
                {week.map((day, di) => {
                  const dateKey = day ? formatDateKey(year, month, day) : '';
                  const entry = day ? classMap[dateKey] : null;
                  const isToday = day && dateKey === formatDateKey(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

                  return (
                    <div
                      key={di}
                      className={`min-h-[60px] p-1 border-r last:border-r-0 text-xs ${
                        !day ? 'bg-muted/20' : ''
                      }`}
                    >
                      {day && (
                        <>
                          <span className={`inline-block w-5 h-5 text-center leading-5 rounded-full text-[11px] font-medium ${
                            isToday ? 'bg-primary text-primary-foreground' : ''
                          }`}>
                            {day}
                          </span>

                          {entry ? (
                            <div className="mt-0.5">
                              <div className="flex items-center gap-0.5 bg-primary/10 text-primary rounded px-1 py-0.5">
                                <Clock className="h-2.5 w-2.5 shrink-0" />
                                <span className="text-[9px] font-medium truncate">{entry.label}</span>
                                <button
                                  onClick={() => removeClass(dateKey)}
                                  className="ml-auto shrink-0 hover:text-destructive"
                                >
                                  <X className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <Popover
                              open={bookingDay === dateKey}
                              onOpenChange={(open) => {
                                if (!open) setBookingDay(null);
                              }}
                            >
                              <PopoverTrigger asChild>
                                <button
                                  className="mt-0.5 text-[9px] text-primary hover:underline"
                                  onClick={() => handleBookClass(dateKey)}
                                >
                                  Book a class
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-56 p-3" align="start">
                                <div className="space-y-2">
                                  <p className="text-xs font-medium">Set class time</p>
                                  <div className="space-y-1">
                                    <label className="text-[10px] text-muted-foreground">Start</label>
                                    <Select value={selectedTime} onValueChange={setSelectedTime}>
                                      <SelectTrigger className="h-7 text-xs">
                                        <SelectValue placeholder="Start time" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {TIME_OPTIONS.map(t => (
                                          <SelectItem key={t} value={t}>{t}</SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[10px] text-muted-foreground">End</label>
                                    <Select value={selectedEndTime} onValueChange={setSelectedEndTime}>
                                      <SelectTrigger className="h-7 text-xs">
                                        <SelectValue placeholder="End time" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {TIME_OPTIONS.filter(t => t > selectedTime).map(t => (
                                          <SelectItem key={t} value={t}>{t}</SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <Button
                                    size="sm"
                                    className="w-full h-7 text-xs"
                                    disabled={!selectedTime}
                                    onClick={confirmBooking}
                                  >
                                    Confirm
                                  </Button>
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

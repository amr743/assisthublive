import { useState, useEffect } from 'react';
import { useOutlookCalendar } from '@/hooks/useOutlookCalendar';
import { useMicrosoftAuth } from '@/hooks/useMicrosoftAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MicrosoftAuthButton } from './MicrosoftAuthButton';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  RefreshCw,
  Video,
  MapPin,
  Clock,
  Users,
  Trash2
} from 'lucide-react';
import { format, parseISO, isSameDay, isToday, addDays } from 'date-fns';

export function CalendarSidebar() {
  const { status } = useMicrosoftAuth();
  const { 
    events, 
    todayEvents,
    loading, 
    listEvents,
    getTodayEvents,
    createEvent,
    deleteEvent
  } = useOutlookCalendar();
  
  const [createOpen, setCreateOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newStartTime, setNewStartTime] = useState('');
  const [newEndTime, setNewEndTime] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newIsOnline, setNewIsOnline] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    if (status.connected && !status.expired) {
      getTodayEvents();
      // Load events for the next 7 days
      const startDate = new Date().toISOString();
      const endDate = addDays(new Date(), 7).toISOString();
      listEvents(startDate, endDate);
    }
  }, [status.connected, status.expired, getTodayEvents, listEvents]);

  const handleCreateEvent = async () => {
    if (!newSubject || !newStartDate || !newStartTime || !newEndTime) return;
    
    const startDateTime = `${newStartDate}T${newStartTime}:00`;
    const endDateTime = `${newStartDate}T${newEndTime}:00`;
    
    const result = await createEvent({
      subject: newSubject,
      startDateTime,
      endDateTime,
      location: newLocation || undefined,
      isOnlineMeeting: newIsOnline
    });
    
    if (result) {
      setCreateOpen(false);
      setNewSubject('');
      setNewStartDate('');
      setNewStartTime('');
      setNewEndTime('');
      setNewLocation('');
      setNewIsOnline(false);
      getTodayEvents();
      listEvents();
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    await deleteEvent(eventId);
    getTodayEvents();
    listEvents();
  };

  if (!status.connected || status.expired) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="font-semibold text-lg mb-2">Connect Calendar</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Connect your Microsoft 365 account to access your calendar.
        </p>
        <MicrosoftAuthButton />
      </div>
    );
  }

  const groupEventsByDate = () => {
    const grouped: Record<string, typeof events> = {};
    events.forEach(event => {
      const dateKey = format(parseISO(event.start.dateTime), 'yyyy-MM-dd');
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(event);
    });
    return grouped;
  };

  const groupedEvents = groupEventsByDate();

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b">
        <h3 className="font-semibold">Calendar</h3>
        <div className="flex gap-1">
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon">
                <Plus className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[400px]">
              <DialogHeader>
                <DialogTitle>New Event</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Title</Label>
                  <Input
                    placeholder="Event title"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Start Time</Label>
                    <Input
                      type="time"
                      value={newStartTime}
                      onChange={(e) => setNewStartTime(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>End Time</Label>
                    <Input
                      type="time"
                      value={newEndTime}
                      onChange={(e) => setNewEndTime(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label>Location</Label>
                  <Input
                    placeholder="Location (optional)"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="online-meeting">Teams Meeting</Label>
                  <Switch
                    id="online-meeting"
                    checked={newIsOnline}
                    onCheckedChange={setNewIsOnline}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleCreateEvent} 
                    disabled={!newSubject || !newStartDate || !newStartTime || !newEndTime}
                  >
                    Create
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <Button variant="ghost" size="icon" onClick={() => { getTodayEvents(); listEvents(); }}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Today's Events */}
      {todayEvents.length > 0 && (
        <div className="p-3 border-b bg-accent/50">
          <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <CalendarIcon className="h-4 w-4" />
            Today
          </h4>
          <div className="space-y-2">
            {todayEvents.map((event) => (
              <div key={event.id} className="flex items-center gap-2 text-sm">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">
                  {format(parseISO(event.start.dateTime), 'HH:mm')}
                </span>
                <span className="font-medium truncate flex-1">{event.subject}</span>
                {event.isOnlineMeeting && (
                  <Video className="h-3 w-3 text-primary" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {loading ? (
            Array(3).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))
          ) : Object.keys(groupedEvents).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No upcoming events
            </p>
          ) : (
            Object.entries(groupedEvents).map(([dateKey, dayEvents]) => (
              <div key={dateKey}>
                <h4 className="text-xs font-semibold text-muted-foreground mb-2">
                  {isToday(parseISO(dateKey)) 
                    ? 'TODAY' 
                    : format(parseISO(dateKey), 'EEEE, MMM d').toUpperCase()}
                </h4>
                <div className="space-y-2">
                  {dayEvents.map((event) => (
                    <Card key={event.id} className="overflow-hidden">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{event.subject}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                              <Clock className="h-3 w-3" />
                              <span>
                                {format(parseISO(event.start.dateTime), 'HH:mm')} - {format(parseISO(event.end.dateTime), 'HH:mm')}
                              </span>
                            </div>
                            {event.location?.displayName && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                                <MapPin className="h-3 w-3" />
                                <span className="truncate">{event.location.displayName}</span>
                              </div>
                            )}
                            {event.attendees && event.attendees.length > 0 && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                                <Users className="h-3 w-3" />
                                <span>{event.attendees.length} attendees</span>
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {event.isOnlineMeeting && (
                              <Badge variant="secondary" className="text-xs">
                                <Video className="h-3 w-3 mr-1" />
                                Teams
                              </Badge>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => handleDeleteEvent(event.id)}
                            >
                              <Trash2 className="h-3 w-3 text-muted-foreground" />
                            </Button>
                          </div>
                        </div>
                        {event.onlineMeetingUrl && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full mt-2"
                            onClick={() => window.open(event.onlineMeetingUrl, '_blank')}
                          >
                            <Video className="h-3 w-3 mr-2" />
                            Join Meeting
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

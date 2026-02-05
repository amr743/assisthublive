import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface CalendarEvent {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  location?: { displayName: string };
  isOnlineMeeting: boolean;
  onlineMeetingUrl?: string;
  attendees?: Array<{ emailAddress: { name: string; address: string }; type: string }>;
  organizer?: { emailAddress: { name: string; address: string } };
  body?: { content: string; contentType: string };
}

export function useOutlookCalendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [todayEvents, setTodayEvents] = useState<CalendarEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const getAuthToken = async () => {
    const { data: session } = await supabase.auth.getSession();
    return session?.session?.access_token;
  };

  const listEvents = useCallback(async (startDate?: string, endDate?: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const params = new URLSearchParams({ action: 'list-events' });
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-calendar-proxy?${params}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setEvents(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to list events:', error);
      toast({
        title: 'Failed to Load Calendar',
        description: error instanceof Error ? error.message : 'Could not load calendar events.',
        variant: 'destructive'
      });
      return [];
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const getTodayEvents = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-calendar-proxy?action=today-events`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setTodayEvents(data.value || []);
      return data.value || [];
    } catch (error) {
      console.error('Failed to get today events:', error);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const getEvent = useCallback(async (eventId: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-calendar-proxy?action=get-event&eventId=${encodeURIComponent(eventId)}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setSelectedEvent(data);
      return data;
    } catch (error) {
      console.error('Failed to get event:', error);
      toast({
        title: 'Failed to Load Event',
        description: error instanceof Error ? error.message : 'Could not load event.',
        variant: 'destructive'
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const createEvent = useCallback(async (eventData: {
    subject: string;
    startDateTime: string;
    endDateTime: string;
    location?: string;
    attendees?: string[];
    body?: string;
    isOnlineMeeting?: boolean;
  }) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-calendar-proxy?action=create-event`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventData),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Event Created',
        description: 'Your calendar event has been created.',
      });

      return data;
    } catch (error) {
      console.error('Failed to create event:', error);
      toast({
        title: 'Failed to Create Event',
        description: error instanceof Error ? error.message : 'Could not create event.',
        variant: 'destructive'
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const updateEvent = useCallback(async (eventId: string, updates: {
    subject?: string;
    startDateTime?: string;
    endDateTime?: string;
    location?: string;
    body?: string;
  }) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-calendar-proxy?action=update-event`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ eventId, ...updates }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Event Updated',
        description: 'Your calendar event has been updated.',
      });

      return data;
    } catch (error) {
      console.error('Failed to update event:', error);
      toast({
        title: 'Failed to Update Event',
        description: error instanceof Error ? error.message : 'Could not update event.',
        variant: 'destructive'
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const deleteEvent = useCallback(async (eventId: string) => {
    try {
      setLoading(true);
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ms-calendar-proxy?action=delete-event`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ eventId }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Event Deleted',
        description: 'Your calendar event has been deleted.',
      });

      // Remove from local state
      setEvents(prev => prev.filter(e => e.id !== eventId));
      setTodayEvents(prev => prev.filter(e => e.id !== eventId));

      return true;
    } catch (error) {
      console.error('Failed to delete event:', error);
      toast({
        title: 'Failed to Delete Event',
        description: error instanceof Error ? error.message : 'Could not delete event.',
        variant: 'destructive'
      });
      return false;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  return {
    events,
    todayEvents,
    selectedEvent,
    loading,
    listEvents,
    getTodayEvents,
    getEvent,
    createEvent,
    updateEvent,
    deleteEvent,
    setSelectedEvent
  };
}

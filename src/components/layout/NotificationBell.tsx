import { useState, useEffect, useCallback, useRef } from 'react';
import { Bell, Check, CheckCheck, Volume2, VolumeX, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  source_type: string | null;
  source_id: string | null;
  is_read: boolean;
  created_at: string;
}

interface NotifPrefs {
  sound_alerts: boolean;
  notify_chat: boolean;
  notify_tickets: boolean;
  notify_tasks: boolean;
  notify_leads: boolean;
}

const DEFAULT_PREFS: NotifPrefs = {
  sound_alerts: false,
  notify_chat: true,
  notify_tickets: true,
  notify_tasks: true,
  notify_leads: true,
};

const TYPE_ICONS: Record<string, string> = {
  task_due: '⏰',
  task_start: '▶️',
  plan_published: '📋',
  ticket_assigned: '🎫',
  ticket_submitted: '📨',
  ticket_update: '🎫',
  coaching_booked: '🎯',
  follow_up_due: '📞',
  chat_message: '💬',
  lead_imported: '📥',
  lead_reallocated: '🔄',
  system: '🔔',
};

const TYPE_TO_PREF: Record<string, keyof NotifPrefs> = {
  chat_message: 'notify_chat',
  ticket_assigned: 'notify_tickets',
  ticket_submitted: 'notify_tickets',
  ticket_update: 'notify_tickets',
  task_start: 'notify_tasks',
  task_due: 'notify_tasks',
  lead_imported: 'notify_leads',
  lead_reallocated: 'notify_leads',
};

function isTypeEnabled(type: string, prefs: NotifPrefs): boolean {
  const prefKey = TYPE_TO_PREF[type];
  if (!prefKey) return true; // system/unknown types always shown
  return prefs[prefKey] as boolean;
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [soundActive, setSoundActive] = useState(false);
  const prefsRef = useRef<NotifPrefs>(DEFAULT_PREFS);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Load preferences
  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from('user_settings')
      .select('sound_alerts, notify_chat, notify_tickets, notify_tasks, notify_leads')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          prefsRef.current = {
            sound_alerts: data.sound_alerts ?? DEFAULT_PREFS.sound_alerts,
            notify_chat: (data as any).notify_chat ?? DEFAULT_PREFS.notify_chat,
            notify_tickets: (data as any).notify_tickets ?? DEFAULT_PREFS.notify_tickets,
            notify_tasks: (data as any).notify_tasks ?? DEFAULT_PREFS.notify_tasks,
            notify_leads: (data as any).notify_leads ?? DEFAULT_PREFS.notify_leads,
          };
        }
      });
  }, [user?.id]);

  // Fetch notifications (filtered by prefs)
  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);

    if (data) {
      const filtered = (data as Notification[]).filter(n => isTypeEnabled(n.type, prefsRef.current));
      setNotifications(filtered.slice(0, 20));
      setUnreadCount(filtered.filter(n => !n.is_read).length);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Realtime subscription
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotif = payload.new as Notification;
          // Check if this type is enabled
          if (!isTypeEnabled(newNotif.type, prefsRef.current)) return;

          setNotifications(prev => [newNotif, ...prev].slice(0, 20));
          setUnreadCount(prev => prev + 1);
          if (newNotif.type === 'task_start' || newNotif.type === 'task_due') {
            playTaskAlertSound();
          } else {
            playAlertSound();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Unlock AudioContext on ANY user gesture (click/keydown anywhere on the page)
  useEffect(() => {
    if (soundActive || !prefsRef.current.sound_alerts) return;

    const unlock = () => {
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new AudioContext();
        }
        if (audioContextRef.current.state === 'suspended') {
          audioContextRef.current.resume();
        }
        setSoundActive(true);
      } catch {
        // AudioContext not available
      }
      document.removeEventListener('click', unlock);
      document.removeEventListener('keydown', unlock);
    };

    document.addEventListener('click', unlock);
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('click', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, [soundActive]);

  const handleBellClick = useCallback(() => {
    // Bell click still serves as manual unlock fallback
    if (!soundActive && prefsRef.current.sound_alerts) {
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new AudioContext();
        }
        if (audioContextRef.current.state === 'suspended') {
          audioContextRef.current.resume();
        }
        setSoundActive(true);
      } catch {
        // AudioContext not available
      }
    }
  }, [soundActive]);

  const getAudioContext = useCallback(async () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext();
    }
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx;
  }, []);

  const playAlertSound = useCallback(async () => {
    if (!prefsRef.current.sound_alerts) return;
    try {
      const ctx = await getAudioContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);
      oscillator.frequency.setValueAtTime(880, ctx.currentTime);
      oscillator.type = 'sine';
      gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.3);
    } catch (e) {
      console.warn('NotificationBell: Could not play alert sound', e);
    }
  }, [getAudioContext]);

  // Louder, 5-second repeating ring for task start/end notifications
  const playTaskAlertSound = useCallback(async () => {
    if (!prefsRef.current.sound_alerts) return;
    try {
      const ctx = await getAudioContext();
      const totalDuration = 5;
      const ringInterval = 0.6; // each ring cycle
      const rings = Math.floor(totalDuration / ringInterval);

      for (let i = 0; i < rings; i++) {
        const t = ctx.currentTime + i * ringInterval;

        // High tone
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(1200, t);
        osc1.frequency.setValueAtTime(900, t + 0.15);
        gain1.gain.setValueAtTime(0.7, t);
        gain1.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
        gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc1.start(t);
        osc1.stop(t + 0.35);

        // Harmonic overlay for richer tone
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1800, t);
        osc2.frequency.setValueAtTime(1350, t + 0.15);
        gain2.gain.setValueAtTime(0.35, t);
        gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc2.start(t);
        osc2.stop(t + 0.3);
      }
    } catch (e) {
      console.warn('NotificationBell: Could not play task alert sound', e);
    }
  }, [getAudioContext]);

  const markAsRead = async (id: string) => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);

    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, is_read: true } : n))
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const markAllRead = async () => {
    if (!user?.id) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const getNavigationTarget = (n: Notification): string | null => {
    switch (n.type) {
      case 'ticket_assigned':
      case 'ticket_submitted':
      case 'ticket_update':
        return '/tickets';
      case 'lead_reallocated':
        return n.source_id ? `/customer/${n.source_id}` : '/my-customers';
      case 'lead_imported':
        return '/my-customers';
      case 'task_start':
      case 'task_due':
      case 'plan_published':
      case 'follow_up_due':
        return '/planner';
      case 'chat_message':
        return '/team-chat';
      case 'coaching_booked':
        return '/coaching-hub';
      default:
        return null;
    }
  };

  const handleNotificationClick = async (n: Notification) => {
    if (!n.is_read) {
      await markAsRead(n.id);
    }
    setOpen(false);
    const target = getNavigationTarget(n);
    if (target) {
      navigate(target);
    }
  };

  const showSoundHint = prefsRef.current.sound_alerts && !soundActive;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" onClick={handleBellClick} title={showSoundHint ? 'Click to enable sound alerts' : undefined}>
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 w-4 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
          {prefsRef.current.sound_alerts && (
            <span className="absolute -bottom-0.5 -right-0.5">
              {soundActive ? (
                <Volume2 className="h-3 w-3 text-primary" />
              ) : (
                <VolumeX className="h-3 w-3 text-muted-foreground animate-pulse" />
              )}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h4 className="font-semibold text-sm">Notifications</h4>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="text-xs h-7" onClick={markAllRead}>
              <CheckCheck className="h-3 w-3 mr-1" />
              Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="h-[300px]">
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No notifications yet
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 hover:bg-accent/50 transition-colors cursor-pointer group ${!n.is_read ? 'bg-primary/5' : ''}`}
                  onClick={() => handleNotificationClick(n)}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-base mt-0.5">{TYPE_ICONS[n.type] || '🔔'}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-sm font-medium truncate ${!n.is_read ? 'text-foreground' : 'text-muted-foreground'}`}>
                          {n.title}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {!n.is_read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 w-5 p-0"
                              onClick={(e) => { e.stopPropagation(); markAsRead(n.id); }}
                            >
                              <Check className="h-3 w-3" />
                            </Button>
                          )}
                          {getNavigationTarget(n) && (
                            <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                      <span className="text-[10px] text-muted-foreground/60 mt-1 block">
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

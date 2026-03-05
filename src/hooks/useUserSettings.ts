import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface UserSettings {
  language: string;
  timezone: string;
  theme: string;
  date_format: string;
  time_format: string;
  first_day_of_week: string;
  ai_language: string;
  notifications_enabled: boolean;
  dark_mode: boolean;
  compact_view: boolean;
  tts_enabled: boolean;
  auto_read_ai: boolean;
  notify_chat: boolean;
  notify_tickets: boolean;
  notify_tasks: boolean;
  notify_leads: boolean;
}

const defaultSettings: UserSettings = {
  language: 'en',
  timezone: 'UTC+8',
  theme: 'light',
  date_format: 'MM/DD/YYYY',
  time_format: '12h',
  first_day_of_week: 'sunday',
  ai_language: 'auto',
  notifications_enabled: true,
  dark_mode: false,
  compact_view: false,
  tts_enabled: true,
  auto_read_ai: false,
  notify_chat: true,
  notify_tickets: true,
  notify_tasks: true,
  notify_leads: true,
};

export function useUserSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error loading settings:', error);
      }

      if (data) {
        setSettings({
          language: data.language || defaultSettings.language,
          timezone: data.timezone || defaultSettings.timezone,
          theme: data.theme || defaultSettings.theme,
          date_format: data.date_format || defaultSettings.date_format,
          time_format: data.time_format || defaultSettings.time_format,
          first_day_of_week: data.first_day_of_week || defaultSettings.first_day_of_week,
          ai_language: data.ai_language || defaultSettings.ai_language,
          notifications_enabled: data.email_notifications ?? defaultSettings.notifications_enabled,
          dark_mode: data.dark_mode ?? defaultSettings.dark_mode,
          compact_view: data.compact_view ?? defaultSettings.compact_view,
          tts_enabled: data.tts_enabled ?? defaultSettings.tts_enabled,
          auto_read_ai: data.auto_read_ai ?? defaultSettings.auto_read_ai,
          notify_chat: (data as any).notify_chat ?? defaultSettings.notify_chat,
          notify_tickets: (data as any).notify_tickets ?? defaultSettings.notify_tickets,
          notify_tasks: (data as any).notify_tasks ?? defaultSettings.notify_tasks,
          notify_leads: (data as any).notify_leads ?? defaultSettings.notify_leads,
        });
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateSettings = useCallback(async (updates: Partial<UserSettings>) => {
    if (!user?.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('user_settings')
        .upsert({
          user_id: user.id,
          ...updates,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id',
        });

      if (error) throw error;

      setSettings(prev => ({ ...prev, ...updates }));
      toast.success('Settings saved');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  }, [user?.id]);

  const updateSingleSetting = useCallback(async <K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K]
  ) => {
    await updateSettings({ [key]: value });
  }, [updateSettings]);

  return {
    settings,
    loading,
    saving,
    updateSettings,
    updateSingleSetting,
    refreshSettings: loadSettings,
  };
}

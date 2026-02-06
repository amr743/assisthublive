import { useCallback, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { useUserSettings } from './useUserSettings';

export function useDateFormatter() {
  const { settings } = useUserSettings();

  const dateFormatMap: Record<string, string> = useMemo(() => ({
    'MM/DD/YYYY': 'MM/dd/yyyy',
    'DD/MM/YYYY': 'dd/MM/yyyy',
    'YYYY-MM-DD': 'yyyy-MM-dd',
    'DD MMM YYYY': 'dd MMM yyyy',
  }), []);

  const timeFormatMap: Record<string, string> = useMemo(() => ({
    '12h': 'h:mm a',
    '24h': 'HH:mm',
  }), []);

  const getDateFormat = useCallback(() => {
    return dateFormatMap[settings.date_format] || 'MM/dd/yyyy';
  }, [settings.date_format, dateFormatMap]);

  const getTimeFormat = useCallback(() => {
    return timeFormatMap[settings.time_format] || 'h:mm a';
  }, [settings.time_format, timeFormatMap]);

  const formatDate = useCallback((date: Date | string | null | undefined): string => {
    if (!date) return '-';
    try {
      const dateObj = typeof date === 'string' ? parseISO(date) : date;
      return format(dateObj, getDateFormat());
    } catch {
      return '-';
    }
  }, [getDateFormat]);

  const formatTime = useCallback((date: Date | string | null | undefined): string => {
    if (!date) return '-';
    try {
      const dateObj = typeof date === 'string' ? parseISO(date) : date;
      return format(dateObj, getTimeFormat());
    } catch {
      return '-';
    }
  }, [getTimeFormat]);

  const formatDateTime = useCallback((date: Date | string | null | undefined): string => {
    if (!date) return '-';
    try {
      const dateObj = typeof date === 'string' ? parseISO(date) : date;
      return format(dateObj, `${getDateFormat()} ${getTimeFormat()}`);
    } catch {
      return '-';
    }
  }, [getDateFormat, getTimeFormat]);

  const formatRelative = useCallback((date: Date | string | null | undefined): string => {
    if (!date) return '-';
    try {
      const dateObj = typeof date === 'string' ? parseISO(date) : date;
      const now = new Date();
      const diff = now.getTime() - dateObj.getTime();
      
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);
      
      if (minutes < 1) return 'Just now';
      if (minutes < 60) return `${minutes}m ago`;
      if (hours < 24) return `${hours}h ago`;
      if (days < 7) return `${days}d ago`;
      
      return formatDate(dateObj);
    } catch {
      return '-';
    }
  }, [formatDate]);

  return {
    formatDate,
    formatTime,
    formatDateTime,
    formatRelative,
    dateFormat: settings.date_format,
    timeFormat: settings.time_format,
    timezone: settings.timezone,
  };
}

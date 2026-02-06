import { useState, useEffect } from 'react';
import { Clock, Calendar, Globe2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useUserSettings } from '@/hooks/useUserSettings';
import { useTranslation } from '@/hooks/useTranslation';
import { format } from 'date-fns';

const timezones = [
  { value: 'UTC-12', label: 'UTC-12 (Baker Island)' },
  { value: 'UTC-11', label: 'UTC-11 (American Samoa)' },
  { value: 'UTC-10', label: 'UTC-10 (Hawaii)' },
  { value: 'UTC-9', label: 'UTC-9 (Alaska)' },
  { value: 'UTC-8', label: 'UTC-8 (Pacific Time)' },
  { value: 'UTC-7', label: 'UTC-7 (Mountain Time)' },
  { value: 'UTC-6', label: 'UTC-6 (Central Time)' },
  { value: 'UTC-5', label: 'UTC-5 (Eastern Time)' },
  { value: 'UTC-4', label: 'UTC-4 (Atlantic Time)' },
  { value: 'UTC-3', label: 'UTC-3 (Buenos Aires)' },
  { value: 'UTC-2', label: 'UTC-2 (Mid-Atlantic)' },
  { value: 'UTC-1', label: 'UTC-1 (Azores)' },
  { value: 'UTC+0', label: 'UTC+0 (London, Lisbon)' },
  { value: 'UTC+1', label: 'UTC+1 (Paris, Berlin)' },
  { value: 'UTC+2', label: 'UTC+2 (Cairo, Athens)' },
  { value: 'UTC+3', label: 'UTC+3 (Riyadh, Moscow)' },
  { value: 'UTC+4', label: 'UTC+4 (Dubai, Abu Dhabi)' },
  { value: 'UTC+5', label: 'UTC+5 (Karachi, Tashkent)' },
  { value: 'UTC+5:30', label: 'UTC+5:30 (India, Sri Lanka)' },
  { value: 'UTC+6', label: 'UTC+6 (Dhaka, Almaty)' },
  { value: 'UTC+7', label: 'UTC+7 (Bangkok, Jakarta)' },
  { value: 'UTC+8', label: 'UTC+8 (Beijing, Manila, Singapore)' },
  { value: 'UTC+9', label: 'UTC+9 (Tokyo, Seoul)' },
  { value: 'UTC+10', label: 'UTC+10 (Sydney, Melbourne)' },
  { value: 'UTC+11', label: 'UTC+11 (Solomon Islands)' },
  { value: 'UTC+12', label: 'UTC+12 (Auckland, Fiji)' },
];

const dateFormats = [
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY', example: '02/06/2026' },
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY', example: '06/02/2026' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD', example: '2026-02-06' },
  { value: 'DD MMM YYYY', label: 'DD MMM YYYY', example: '06 Feb 2026' },
];

const timeFormats = [
  { value: '12h', label: '12-hour (AM/PM)', example: '2:30 PM' },
  { value: '24h', label: '24-hour', example: '14:30' },
];

const daysOfWeek = [
  { value: 'sunday', labelKey: 'day.sunday' },
  { value: 'monday', labelKey: 'day.monday' },
  { value: 'saturday', labelKey: 'day.saturday' },
];

export function DateTimeSettings() {
  const { settings, updateSingleSetting, saving } = useUserSettings();
  const { t } = useTranslation();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          <CardTitle>{t('settings.dateTime', 'Date & Time')}</CardTitle>
        </div>
        <CardDescription>
          {t('settings.dateTimeDescription', 'Configure timezone and date formats')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Time Display */}
        <div className="p-4 bg-muted/50 rounded-lg">
          <div className="text-sm text-muted-foreground mb-1">Current Time</div>
          <div className="text-2xl font-mono font-semibold">
            {format(currentTime, settings.time_format === '24h' ? 'HH:mm:ss' : 'h:mm:ss a')}
          </div>
          <div className="text-sm text-muted-foreground">
            {settings.timezone}
          </div>
        </div>

        {/* Timezone */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Globe2 className="h-4 w-4" />
            {t('settings.timezone', 'Timezone')}
          </Label>
          <Select 
            value={settings.timezone} 
            onValueChange={(value) => updateSingleSetting('timezone', value)}
            disabled={saving}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select timezone" />
            </SelectTrigger>
            <SelectContent>
              {timezones.map((tz) => (
                <SelectItem key={tz.value} value={tz.value}>
                  {tz.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date Format */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {t('settings.dateFormat', 'Date Format')}
          </Label>
          <Select 
            value={settings.date_format} 
            onValueChange={(value) => updateSingleSetting('date_format', value)}
            disabled={saving}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select date format" />
            </SelectTrigger>
            <SelectContent>
              {dateFormats.map((df) => (
                <SelectItem key={df.value} value={df.value}>
                  <span>{df.label}</span>
                  <span className="ml-2 text-muted-foreground">({df.example})</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Time Format */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            {t('settings.timeFormat', 'Time Format')}
          </Label>
          <Select 
            value={settings.time_format} 
            onValueChange={(value) => updateSingleSetting('time_format', value)}
            disabled={saving}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select time format" />
            </SelectTrigger>
            <SelectContent>
              {timeFormats.map((tf) => (
                <SelectItem key={tf.value} value={tf.value}>
                  <span>{tf.label}</span>
                  <span className="ml-2 text-muted-foreground">({tf.example})</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* First Day of Week */}
        <div className="space-y-2">
          <Label>{t('settings.firstDayOfWeek', 'First Day of Week')}</Label>
          <Select 
            value={settings.first_day_of_week} 
            onValueChange={(value) => updateSingleSetting('first_day_of_week', value)}
            disabled={saving}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select first day" />
            </SelectTrigger>
            <SelectContent>
              {daysOfWeek.map((day) => (
                <SelectItem key={day.value} value={day.value}>
                  {t(day.labelKey, day.value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

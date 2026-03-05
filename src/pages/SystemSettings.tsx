import { useState, useEffect } from 'react';
import { Bell, Shield, Database, Volume2, MessageSquare, Ticket, ListChecks, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { TroubleshootingPanel } from '@/components/settings/TroubleshootingPanel';
import { KBManagementPanel } from '@/components/settings/KBManagementPanel';
import { AIAccessControlPanel } from '@/components/settings/AIAccessControlPanel';
import { SystemArchitecturePanel } from '@/components/settings/SystemArchitecturePanel';
import { IntegrationFlowDashboard } from '@/components/settings/IntegrationFlowDashboard';
import { DeploymentStatusPanel } from '@/components/settings/DeploymentStatusPanel';
import { ThemeSelector } from '@/components/settings/ThemeSelector';
import { LanguageSettings } from '@/components/settings/LanguageSettings';
import { DateTimeSettings } from '@/components/settings/DateTimeSettings';
import { AILanguagePanel } from '@/components/settings/AILanguagePanel';
import { PasswordResetRequestForm } from '@/components/settings/PasswordResetRequestForm';
import { useUserSettings } from '@/hooks/useUserSettings';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface UserSettings {
  email_notifications: boolean;
  push_notifications: boolean;
  sound_alerts: boolean;
  two_factor_enabled: boolean;
  session_timeout_enabled: boolean;
}

const defaultSettings: UserSettings = {
  email_notifications: true,
  push_notifications: true,
  sound_alerts: true,
  two_factor_enabled: false,
  session_timeout_enabled: true,
};

export default function SystemSettings() {
  const { role, user } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);
  const { settings: userSettings, updateSingleSetting, loading: userSettingsLoading } = useUserSettings();
  
  // Data Management only visible to: Admin, BLM, Real-time Analyst, Reporting Team
  const canAccessDataManagement = ['admin', 'business_line_manager', 'realtime_analyst', 'reporting_team'].includes(role);
  
  // AI Access Control only visible to Admin
  const canAccessAIControl = role === 'admin';
  
  // System Architecture visible to Admin only
  const canAccessArchitecture = role === 'admin';

  useEffect(() => {
    fetchUserSettings();
  }, []);

  const fetchUserSettings = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsLoading(false);
        return;
      }
      
      const { data, error } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (data && !error) {
        setSettings({
          email_notifications: data.email_notifications ?? defaultSettings.email_notifications,
          push_notifications: data.push_notifications ?? defaultSettings.push_notifications,
          sound_alerts: data.sound_alerts ?? defaultSettings.sound_alerts,
          two_factor_enabled: data.two_factor_enabled ?? defaultSettings.two_factor_enabled,
          session_timeout_enabled: data.session_timeout_enabled ?? defaultSettings.session_timeout_enabled,
        });
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSettingChange = async (key: keyof UserSettings, value: boolean) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      const newSettings = { ...settings, [key]: value };
      setSettings(newSettings);
      
      const { error } = await supabase
        .from('user_settings')
        .upsert({
          user_id: user.id,
          ...newSettings,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id'
        });
      
      if (error) throw error;
      toast.success('Setting updated');
    } catch (error) {
      console.error('Error saving setting:', error);
      toast.error('Failed to save setting');
      setSettings(prev => ({ ...prev, [key]: !value }));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">System Settings</h1>
        <p className="text-muted-foreground">Configure system preferences and options</p>
      </div>

      <Tabs defaultValue="appearance" className="w-full">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5 gap-2">
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="localization">Language & Region</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          {canAccessAIControl && <TabsTrigger value="ai">AI Settings</TabsTrigger>}
        </TabsList>

        {/* Appearance Tab */}
        <TabsContent value="appearance" className="space-y-6">
          <ThemeSelector />
          
          {/* Speech / TTS Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Volume2 className="h-5 w-5" />
                Speech Settings
              </CardTitle>
              <CardDescription>Configure text-to-speech and auto-read preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="tts-enabled">Text-to-Speech Enabled</Label>
                  <p className="text-sm text-muted-foreground">Enable or disable text-to-speech across the entire app</p>
                </div>
                <Switch
                  id="tts-enabled"
                  checked={userSettings.tts_enabled}
                  onCheckedChange={(checked) => updateSingleSetting('tts_enabled', checked)}
                  disabled={userSettingsLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="auto-read">Auto-Read AI Responses</Label>
                  <p className="text-sm text-muted-foreground">Automatically read AI responses aloud in Assist, Copilot, and Web Rater</p>
                </div>
                <Switch
                  id="auto-read"
                  checked={userSettings.auto_read_ai}
                  onCheckedChange={(checked) => updateSingleSetting('auto_read_ai', checked)}
                  disabled={userSettingsLoading || !userSettings.tts_enabled}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Localization Tab */}
        <TabsContent value="localization" className="space-y-6">
          <LanguageSettings />
          <DateTimeSettings />
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Manage how you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="email-notif">Email notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive updates via email</p>
                </div>
                <Switch 
                  id="email-notif" 
                  checked={settings.email_notifications}
                  onCheckedChange={(checked) => handleSettingChange('email_notifications', checked)}
                  disabled={isLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="push-notif">Push notifications</Label>
                  <p className="text-sm text-muted-foreground">Browser push notifications</p>
                </div>
                <Switch 
                  id="push-notif" 
                  checked={settings.push_notifications}
                  onCheckedChange={(checked) => handleSettingChange('push_notifications', checked)}
                  disabled={isLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="sound-notif">Sound alerts</Label>
                  <p className="text-sm text-muted-foreground">Play sounds for notifications</p>
                </div>
                <Switch 
                  id="sound-notif" 
                  checked={settings.sound_alerts}
                  onCheckedChange={(checked) => handleSettingChange('sound_alerts', checked)}
                  disabled={isLoading}
                />
              </div>
            </CardContent>
          </Card>

          {/* Per-Type Notification Preferences */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Types
              </CardTitle>
              <CardDescription>Choose which notification types appear in your bell and trigger sound alerts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label htmlFor="notify-chat">Chat Messages</Label>
                    <p className="text-sm text-muted-foreground">New messages in team conversations</p>
                  </div>
                </div>
                <Switch
                  id="notify-chat"
                  checked={userSettings.notify_chat}
                  onCheckedChange={(checked) => updateSingleSetting('notify_chat', checked)}
                  disabled={userSettingsLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label htmlFor="notify-tickets">Ticket Updates</Label>
                    <p className="text-sm text-muted-foreground">Ticket creation, assignment, and status changes</p>
                  </div>
                </div>
                <Switch
                  id="notify-tickets"
                  checked={userSettings.notify_tickets}
                  onCheckedChange={(checked) => updateSingleSetting('notify_tickets', checked)}
                  disabled={userSettingsLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label htmlFor="notify-tasks">Task Alerts</Label>
                    <p className="text-sm text-muted-foreground">Task started and completed notifications</p>
                  </div>
                </div>
                <Switch
                  id="notify-tasks"
                  checked={userSettings.notify_tasks}
                  onCheckedChange={(checked) => updateSingleSetting('notify_tasks', checked)}
                  disabled={userSettingsLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label htmlFor="notify-leads">Lead Imports & Reallocations</Label>
                    <p className="text-sm text-muted-foreground">New leads assigned and student reallocations</p>
                  </div>
                </div>
                <Switch
                  id="notify-leads"
                  checked={userSettings.notify_leads}
                  onCheckedChange={(checked) => updateSingleSetting('notify_leads', checked)}
                  disabled={userSettingsLoading}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security Settings
              </CardTitle>
              <CardDescription>Manage your account security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="2fa">Two-factor authentication</Label>
                  <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
                </div>
                <Switch 
                  id="2fa" 
                  checked={settings.two_factor_enabled}
                  onCheckedChange={(checked) => handleSettingChange('two_factor_enabled', checked)}
                  disabled={isLoading}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="session">Session timeout</Label>
                  <p className="text-sm text-muted-foreground">Auto logout after inactivity</p>
                </div>
                <Switch 
                  id="session" 
                  checked={settings.session_timeout_enabled}
                  onCheckedChange={(checked) => handleSettingChange('session_timeout_enabled', checked)}
                  disabled={isLoading}
                />
              </div>
            </CardContent>
          </Card>

          {/* Password Reset Request Form */}
          <PasswordResetRequestForm />
        </TabsContent>

        {/* AI Settings Tab (Admin only) */}
        {canAccessAIControl && (
          <TabsContent value="ai" className="space-y-6">
            <AILanguagePanel />
            <AIAccessControlPanel />
          </TabsContent>
        )}
      </Tabs>

      {/* Admin-only bottom panels: Troubleshooting, KB Management, Integration, Deployment, Architecture */}
      {canAccessArchitecture && (
        <>
          <TroubleshootingPanel />
          <KBManagementPanel />
          <IntegrationFlowDashboard />
          <DeploymentStatusPanel />
          <SystemArchitecturePanel />
        </>
      )}

      {/* Data Management - Only visible to Admin, BLM, RTA, Reporting Team */}
      {canAccessDataManagement && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Data Management
            </CardTitle>
            <CardDescription>Manage your data and exports</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Button variant="outline">Export Data</Button>
            <Button variant="outline">Clear Cache</Button>
            <Button variant="destructive">Delete Account</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

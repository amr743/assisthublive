import { useState, useEffect } from 'react';
import { Bell, Shield, Database, Volume2, Download, Trash, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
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

  const [isExporting, setIsExporting] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-excel-report', {
        body: { reportType: 'user_data_export' },
      });
      if (error) throw error;

      if (data?.url) {
        window.open(data.url, '_blank', 'noopener,noreferrer');
        toast.success('Export generated successfully');
      } else {
        toast.success('Export request submitted. You will be notified when ready.');
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  const handleClearCache = async () => {
    setIsClearingCache(true);
    try {
      // Clear local storage caches (except auth)
      const authKeys = ['supabase.auth.token', 'sb-'];
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && !authKeys.some(prefix => key.startsWith(prefix))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
      toast.success(`Cache cleared (${keysToRemove.length} entries removed)`);
    } catch (error) {
      console.error('Clear cache error:', error);
      toast.error('Failed to clear cache');
    } finally {
      setIsClearingCache(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      const { error } = await supabase.functions.invoke('delete-user', {
        body: { userId: currentUser.id, selfDelete: true },
      });

      if (error) throw error;

      await supabase.auth.signOut();
      toast.success('Account deleted. Redirecting...');
      window.location.href = '/auth';
    } catch (error) {
      console.error('Delete account error:', error);
      toast.error('Failed to delete account. Contact your administrator.');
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
            <Button variant="outline" onClick={handleExportData} disabled={isExporting}>
              {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Export Data
            </Button>
            <Button variant="outline" onClick={handleClearCache} disabled={isClearingCache}>
              {isClearingCache ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash className="mr-2 h-4 w-4" />}
              Clear Cache
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">Delete Account</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete your account and remove all your data from the system.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Yes, delete my account
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

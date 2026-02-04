import { useState, useEffect } from 'react';
import { Bell, Shield, Palette, Globe, Database } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { TroubleshootingPanel } from '@/components/settings/TroubleshootingPanel';
import { AIAccessControlPanel } from '@/components/settings/AIAccessControlPanel';
import { SystemArchitecturePanel } from '@/components/settings/SystemArchitecturePanel';
import { IntegrationFlowDashboard } from '@/components/settings/IntegrationFlowDashboard';
import { DeploymentStatusPanel } from '@/components/settings/DeploymentStatusPanel';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface UserSettings {
  email_notifications: boolean;
  push_notifications: boolean;
  sound_alerts: boolean;
  two_factor_enabled: boolean;
  session_timeout_enabled: boolean;
  dark_mode: boolean;
  compact_view: boolean;
}

const defaultSettings: UserSettings = {
  email_notifications: true,
  push_notifications: true,
  sound_alerts: false,
  two_factor_enabled: false,
  session_timeout_enabled: true,
  dark_mode: false,
  compact_view: false,
};

export default function SystemSettings() {
  const { role } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);
  
  // Data Management only visible to: Admin, BLM, Real-time Analyst, Reporting Team
  const canAccessDataManagement = ['admin', 'business_line_manager', 'realtime_analyst', 'reporting_team'].includes(role);
  
  // AI Access Control only visible to Admin
  const canAccessAIControl = role === 'admin';
  
  // System Architecture visible to: Admin, BLM, OM, TL, Quality, L&D, Reporting, RTA
  const canAccessArchitecture = ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'quality', 'lnd_management', 'reporting_team', 'realtime_analyst'].includes(role);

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
          dark_mode: data.dark_mode ?? defaultSettings.dark_mode,
          compact_view: data.compact_view ?? defaultSettings.compact_view,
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
      // Revert on error
      setSettings(prev => ({ ...prev, [key]: !value }));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">System Settings</h1>
        <p className="text-muted-foreground">Configure system preferences and options</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
            <CardDescription>Manage notification preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-notif">Email notifications</Label>
              <Switch 
                id="email-notif" 
                checked={settings.email_notifications}
                onCheckedChange={(checked) => handleSettingChange('email_notifications', checked)}
                disabled={isLoading}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="push-notif">Push notifications</Label>
              <Switch 
                id="push-notif" 
                checked={settings.push_notifications}
                onCheckedChange={(checked) => handleSettingChange('push_notifications', checked)}
                disabled={isLoading}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="sound-notif">Sound alerts</Label>
              <Switch 
                id="sound-notif" 
                checked={settings.sound_alerts}
                onCheckedChange={(checked) => handleSettingChange('sound_alerts', checked)}
                disabled={isLoading}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Security
            </CardTitle>
            <CardDescription>Security and privacy settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="2fa">Two-factor authentication</Label>
              <Switch 
                id="2fa" 
                checked={settings.two_factor_enabled}
                onCheckedChange={(checked) => handleSettingChange('two_factor_enabled', checked)}
                disabled={isLoading}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="session">Session timeout</Label>
              <Switch 
                id="session" 
                checked={settings.session_timeout_enabled}
                onCheckedChange={(checked) => handleSettingChange('session_timeout_enabled', checked)}
                disabled={isLoading}
              />
            </div>
            <Button variant="outline" className="w-full">
              Change Password
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              Appearance
            </CardTitle>
            <CardDescription>Customize the interface</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="dark-mode">Dark mode</Label>
              <Switch 
                id="dark-mode" 
                checked={settings.dark_mode}
                onCheckedChange={(checked) => handleSettingChange('dark_mode', checked)}
                disabled={isLoading}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="compact">Compact view</Label>
              <Switch 
                id="compact" 
                checked={settings.compact_view}
                onCheckedChange={(checked) => handleSettingChange('compact_view', checked)}
                disabled={isLoading}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Language & Region
            </CardTitle>
            <CardDescription>Localization preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">Language</span>
              <span className="text-sm text-muted-foreground">English (US)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Timezone</span>
              <span className="text-sm text-muted-foreground">UTC+8</span>
            </div>
            <Button variant="outline" className="w-full">
              Change Region
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* AI Troubleshooting Panel - Available to all users */}
      <TroubleshootingPanel />

      {/* Integration Flow Dashboard - Visible to management roles */}
      {canAccessArchitecture && <IntegrationFlowDashboard />}

      {/* Deployment Status Panel - Visible to management roles */}
      {canAccessArchitecture && <DeploymentStatusPanel />}

      {/* System Architecture Documentation - Visible to management roles */}
      {canAccessArchitecture && <SystemArchitecturePanel />}

      {/* AI Access Control - Only visible to Admin */}
      {canAccessAIControl && <AIAccessControlPanel />}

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

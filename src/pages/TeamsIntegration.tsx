import { useState } from 'react';
import { MessageSquare, ExternalLink, AlertCircle, Settings, RefreshCw, Users, Video, Phone } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

export default function TeamsIntegration() {
  const [teamsUrl, setTeamsUrl] = useState('https://teams.microsoft.com/');
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [embedError, setEmbedError] = useState(false);

  const handleRefresh = () => {
    setEmbedError(false);
    const iframe = document.getElementById('teams-embed') as HTMLIFrameElement;
    if (iframe) {
      iframe.src = iframe.src;
    }
  };

  const handleOpenExternal = () => {
    window.open(teamsUrl, '_blank');
  };

  const quickActions = [
    { label: 'Start Meeting', icon: Video, url: 'https://teams.microsoft.com/l/meetup-join/', color: 'bg-purple-500' },
    { label: 'Team Chat', icon: MessageSquare, url: 'https://teams.microsoft.com/l/chat/', color: 'bg-blue-500' },
    { label: 'Call', icon: Phone, url: 'https://teams.microsoft.com/l/call/', color: 'bg-green-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <MessageSquare className="h-8 w-8 text-primary" />
            Team Chat
          </h1>
          <p className="text-muted-foreground mt-1">
            Microsoft Teams integration for team collaboration and messaging
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsConfiguring(!isConfiguring)}>
            <Settings className="h-4 w-4 mr-2" />
            Configure
          </Button>
          <Button variant="default" size="sm" onClick={handleOpenExternal}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Open in New Tab
          </Button>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="flex gap-3">
        {quickActions.map((action) => (
          <Button
            key={action.label}
            variant="outline"
            className="flex-1"
            onClick={() => window.open(action.url, '_blank')}
          >
            <action.icon className="h-4 w-4 mr-2" />
            {action.label}
          </Button>
        ))}
      </div>

      {isConfiguring && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Teams Configuration</CardTitle>
            <CardDescription>
              Configure your Microsoft Teams URL for team chat access
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={teamsUrl}
                onChange={(e) => setTeamsUrl(e.target.value)}
                placeholder="https://teams.microsoft.com/"
                className="flex-1"
              />
              <Button onClick={() => setIsConfiguring(false)}>
                Apply
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Note: Microsoft Teams web app may require authentication. Some features work best 
              in the desktop app. Use "Open in New Tab" for the full experience.
            </p>
          </CardContent>
        </Card>
      )}

      {embedError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Embedding Restricted</AlertTitle>
          <AlertDescription>
            Microsoft Teams restricts iframe embedding for security. 
            Please use the "Open in New Tab" button or the Teams desktop app.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Main Teams Embed */}
        <Card className="lg:col-span-3 overflow-hidden">
          <CardContent className="p-0">
            <div className="relative w-full" style={{ height: 'calc(100vh - 320px)', minHeight: '400px' }}>
              <iframe
                id="teams-embed"
                src={teamsUrl}
                className="w-full h-full border-0"
                title="Microsoft Teams"
                allow="fullscreen; camera; microphone"
                sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-top-navigation"
                onError={() => setEmbedError(true)}
              />
              
              {/* Fallback UI */}
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900/90 to-blue-900/90 flex flex-col items-center justify-center">
                <div className="bg-card p-8 rounded-xl shadow-2xl text-center max-w-md">
                  <div className="bg-primary/10 p-4 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                    <MessageSquare className="h-10 w-10 text-primary" />
                  </div>
                  <h3 className="font-bold text-xl mb-3">Microsoft Teams</h3>
                  <p className="text-muted-foreground text-sm mb-6">
                    Teams works best when opened directly. Click below to launch the full Teams experience.
                  </p>
                  <div className="space-y-3">
                    <Button className="w-full" onClick={handleOpenExternal}>
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open Teams Web App
                    </Button>
                    <Button variant="outline" className="w-full" onClick={() => window.open('https://teams.microsoft.com/dl/launcher/launcher.html', '_blank')}>
                      Download Desktop App
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Team Status */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Users className="h-4 w-4" />
                Team Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  <span className="text-sm">Available</span>
                </div>
                <Badge variant="secondary">12</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  <span className="text-sm">Busy</span>
                </div>
                <Badge variant="secondary">5</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-sm">In Meeting</span>
                </div>
                <Badge variant="secondary">3</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-gray-500" />
                  <span className="text-sm">Away</span>
                </div>
                <Badge variant="secondary">8</Badge>
              </div>
            </CardContent>
          </Card>

          {/* Recent Chats */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Recent Channels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="ghost" className="w-full justify-start h-auto py-2" size="sm">
                <div className="text-left">
                  <p className="font-medium text-sm"># general</p>
                  <p className="text-xs text-muted-foreground">Team announcements</p>
                </div>
              </Button>
              <Button variant="ghost" className="w-full justify-start h-auto py-2" size="sm">
                <div className="text-left">
                  <p className="font-medium text-sm"># quality-updates</p>
                  <p className="text-xs text-muted-foreground">QA team channel</p>
                </div>
              </Button>
              <Button variant="ghost" className="w-full justify-start h-auto py-2" size="sm">
                <div className="text-left">
                  <p className="font-medium text-sm"># coaching-sessions</p>
                  <p className="text-xs text-muted-foreground">Coaching discussions</p>
                </div>
              </Button>
            </CardContent>
          </Card>

          {/* Integration Status */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Integration Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Microsoft 365</span>
                  <Badge variant="outline" className="text-green-500 border-green-500">Connected</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Notifications</span>
                  <Badge variant="outline" className="text-yellow-500 border-yellow-500">Setup</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Bot Integration</span>
                  <Badge variant="outline">Available</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

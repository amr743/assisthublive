import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, RefreshCw, Search, LogIn, LogOut, Users, Video, Phone } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useMicrosoftAuth } from '@/contexts/MicrosoftAuthContext';
import { useMicrosoftGraph, Chat, ChatMessage, Presence } from '@/hooks/useMicrosoftGraph';
import { ChatList } from '@/components/teams/ChatList';
import { ChatThread } from '@/components/teams/ChatThread';
import { PresenceIndicator, PresenceBadge } from '@/components/teams/PresenceIndicator';

export default function TeamsIntegration() {
  const { isAuthenticated, isLoading: authLoading, account, signInWithMicrosoft, signOutFromMicrosoft, error: authError } = useMicrosoftAuth();
  const { getChats, getChatMessages, sendChatMessage, getPresence, getUser, loading: graphLoading } = useMicrosoftGraph();

  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [myPresence, setMyPresence] = useState<Presence | null>(null);
  const [presences, setPresences] = useState<Record<string, Presence>>({});
  const [currentUserId, setCurrentUserId] = useState<string | undefined>();
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Fetch user info and chats when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadUserInfo();
      loadChats();
      loadPresence();
    }
  }, [isAuthenticated]);

  const loadUserInfo = async () => {
    const result = await getUser();
    if (result.data) {
      setCurrentUserId(result.data.id);
    }
  };

  const loadPresence = async () => {
    const result = await getPresence();
    if (result.data) {
      setMyPresence(result.data);
    }
  };

  const loadChats = async () => {
    setIsLoadingChats(true);
    try {
      const result = await getChats();
      if (result.data?.value) {
        setChats(result.data.value);
      }
    } finally {
      setIsLoadingChats(false);
    }
  };

  const handleSelectChat = async (chat: Chat) => {
    setSelectedChat(chat);
    setIsLoadingMessages(true);
    
    try {
      const result = await getChatMessages(chat.id, 50);
      if (result.data?.value) {
        setMessages(result.data.value);
      }
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!selectedChat) return;
    
    setIsSending(true);
    try {
      const result = await sendChatMessage(selectedChat.id, content);
      if (result.data) {
        // Add the new message to the list (prepend since API returns newest first)
        setMessages(prev => [result.data!, ...prev]);
      }
    } catch (err) {
      toast.error('Failed to send message');
    } finally {
      setIsSending(false);
    }
  };

  const filteredChats = searchQuery
    ? chats.filter(chat => {
        const displayName = chat.topic || chat.members?.map(m => m.displayName).join(', ') || '';
        return displayName.toLowerCase().includes(searchQuery.toLowerCase());
      })
    : chats;

  // Team status counts (mock for now - would need to fetch team presences)
  const teamStatusCounts = {
    available: 12,
    busy: 5,
    inMeeting: 3,
    away: 8,
  };

  const quickActions = [
    { label: 'Start Meeting', icon: Video, url: 'https://teams.microsoft.com/l/meetup-join/' },
    { label: 'Team Chat', icon: MessageSquare, url: 'https://teams.microsoft.com/l/chat/' },
    { label: 'Call', icon: Phone, url: 'https://teams.microsoft.com/l/call/' },
  ];

  // Not authenticated view
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <MessageSquare className="h-8 w-8 text-primary" />
              Team Chat
            </h1>
            <p className="text-muted-foreground mt-1">
              Connect your Microsoft account to access Teams
            </p>
          </div>
        </div>

        <Card className="max-w-md mx-auto mt-12">
          <CardContent className="p-8 text-center">
            <div className="bg-primary/10 p-4 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <MessageSquare className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Sign in with Microsoft</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Connect your Microsoft 365 account to chat with your team directly from this app.
            </p>
            {authError && (
              <p className="text-destructive text-sm mb-4">{authError}</p>
            )}
            <Button onClick={signInWithMicrosoft} size="lg" className="w-full">
              <LogIn className="h-5 w-5 mr-2" />
              Sign in with Microsoft
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 h-[calc(100vh-120px)]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <MessageSquare className="h-8 w-8 text-primary" />
              Team Chat
            </h1>
            <p className="text-muted-foreground mt-1">
              {account?.username}
            </p>
          </div>
          {myPresence && (
            <PresenceBadge availability={myPresence.availability} />
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadChats}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={signOutFromMicrosoft}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Quick Actions */}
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

      {/* Main content */}
      <div className="grid grid-cols-12 gap-4 h-[calc(100%-140px)]">
        {/* Chat list */}
        <Card className="col-span-4 overflow-hidden">
          <CardContent className="p-0 h-full flex flex-col">
            {/* Search */}
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search chats..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              <ChatList
                chats={filteredChats}
                selectedChatId={selectedChat?.id || null}
                onSelectChat={handleSelectChat}
                isLoading={isLoadingChats || graphLoading}
                presences={presences}
                currentUserId={currentUserId}
              />
            </div>
          </CardContent>
        </Card>

        {/* Chat thread */}
        <Card className="col-span-5 overflow-hidden">
          <CardContent className="p-0 h-full">
            <ChatThread
              chat={selectedChat}
              messages={messages}
              isLoading={isLoadingMessages}
              isSending={isSending}
              currentUserId={currentUserId}
              onBack={() => {
                setSelectedChat(null);
                setMessages([]);
              }}
              onSendMessage={handleSendMessage}
            />
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="col-span-3 space-y-4">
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
                  <PresenceIndicator availability="Available" size="sm" />
                  <span className="text-sm">Available</span>
                </div>
                <Badge variant="secondary">{teamStatusCounts.available}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PresenceIndicator availability="Busy" size="sm" />
                  <span className="text-sm">Busy</span>
                </div>
                <Badge variant="secondary">{teamStatusCounts.busy}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PresenceIndicator availability="DoNotDisturb" size="sm" />
                  <span className="text-sm">In Meeting</span>
                </div>
                <Badge variant="secondary">{teamStatusCounts.inMeeting}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PresenceIndicator availability="Away" size="sm" />
                  <span className="text-sm">Away</span>
                </div>
                <Badge variant="secondary">{teamStatusCounts.away}</Badge>
              </div>
            </CardContent>
          </Card>

          {/* Recent Channels */}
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
                  <Badge variant="outline" className="text-green-600 border-green-600">Connected</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Real-time Sync</span>
                  <Badge variant="outline" className="text-green-600 border-green-600">Active</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Presence</span>
                  <Badge variant="outline" className="text-green-600 border-green-600">Enabled</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

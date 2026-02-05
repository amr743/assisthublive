import { useState, useEffect } from 'react';
import { useTeamsChat } from '@/hooks/useTeamsChat';
import { useMicrosoftAuth } from '@/hooks/useMicrosoftAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MicrosoftAuthButton } from './MicrosoftAuthButton';
import { 
  MessageSquare, 
  Users, 
  Send, 
  ArrowLeft, 
  RefreshCw,
  Hash
} from 'lucide-react';
import { format } from 'date-fns';

export function TeamsSidebar() {
  const { status } = useMicrosoftAuth();
  const { 
    chats, 
    messages, 
    teams, 
    channels, 
    loading, 
    listChats, 
    getMessages, 
    sendMessage,
    listTeams,
    listChannels
  } = useTeamsChat();
  
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    if (status.connected && !status.expired) {
      listChats();
      listTeams();
    }
  }, [status.connected, status.expired, listChats, listTeams]);

  const handleSelectChat = async (chatId: string) => {
    setSelectedChat(chatId);
    await getMessages(chatId);
  };

  const handleSendMessage = async () => {
    if (!selectedChat || !newMessage.trim()) return;
    await sendMessage(selectedChat, newMessage);
    setNewMessage('');
    await getMessages(selectedChat);
  };

  const handleSelectTeam = async (teamId: string) => {
    setSelectedTeam(teamId);
    await listChannels(teamId);
  };

  if (!status.connected || status.expired) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="font-semibold text-lg mb-2">Connect Microsoft Teams</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Connect your Microsoft 365 account to access Teams chats and channels.
        </p>
        <MicrosoftAuthButton />
      </div>
    );
  }

  if (selectedChat) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-2 p-3 border-b">
          <Button variant="ghost" size="icon" onClick={() => setSelectedChat(null)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span className="font-medium">Chat</span>
        </div>
        
        <ScrollArea className="flex-1 p-3">
          <div className="space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className="flex flex-col">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <span className="font-medium">{msg.from?.user?.displayName || 'Unknown'}</span>
                  <span>{format(new Date(msg.createdDateTime), 'HH:mm')}</span>
                </div>
                <div 
                  className="text-sm bg-muted rounded-lg p-2"
                  dangerouslySetInnerHTML={{ __html: msg.body?.content || '' }}
                />
              </div>
            ))}
          </div>
        </ScrollArea>
        
        <div className="p-3 border-t flex gap-2">
          <Input
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          />
          <Button size="icon" onClick={handleSendMessage} disabled={!newMessage.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b">
        <h3 className="font-semibold">Microsoft Teams</h3>
        <Button variant="ghost" size="icon" onClick={() => { listChats(); listTeams(); }}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
      
      <Tabs defaultValue="chats" className="flex-1 flex flex-col">
        <TabsList className="mx-3 mt-2">
          <TabsTrigger value="chats" className="flex-1">
            <MessageSquare className="h-4 w-4 mr-1" />
            Chats
          </TabsTrigger>
          <TabsTrigger value="teams" className="flex-1">
            <Users className="h-4 w-4 mr-1" />
            Teams
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="chats" className="flex-1 m-0">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-2">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))
              ) : chats.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No chats found
                </p>
              ) : (
                chats.map((chat) => (
                  <Card 
                    key={chat.id} 
                    className="cursor-pointer hover:bg-accent transition-colors"
                    onClick={() => handleSelectChat(chat.id)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium text-sm truncate">
                            {chat.topic || chat.members?.map(m => m.displayName).join(', ') || 'Chat'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {chat.chatType === 'oneOnOne' ? 'Direct' : 'Group'}
                          </p>
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          {format(new Date(chat.lastUpdatedDateTime), 'MMM d')}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </ScrollArea>
        </TabsContent>
        
        <TabsContent value="teams" className="flex-1 m-0">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-2">
              {loading ? (
                Array(3).fill(0).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))
              ) : teams.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No teams found
                </p>
              ) : selectedTeam ? (
                <>
                  <Button 
                    variant="ghost" 
                    className="w-full justify-start mb-2"
                    onClick={() => setSelectedTeam(null)}
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Teams
                  </Button>
                  {channels.map((channel) => (
                    <Card key={channel.id}>
                      <CardContent className="p-3 flex items-center gap-2">
                        <Hash className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium text-sm">{channel.displayName}</span>
                      </CardContent>
                    </Card>
                  ))}
                </>
              ) : (
                teams.map((team) => (
                  <Card 
                    key={team.id}
                    className="cursor-pointer hover:bg-accent transition-colors"
                    onClick={() => handleSelectTeam(team.id)}
                  >
                    <CardHeader className="p-3">
                      <CardTitle className="text-sm">{team.displayName}</CardTitle>
                    </CardHeader>
                    {team.description && (
                      <CardContent className="p-3 pt-0">
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {team.description}
                        </p>
                      </CardContent>
                    )}
                  </Card>
                ))
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}

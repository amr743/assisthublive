import { useState, useEffect } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface Comment {
  id: string;
  comment_text: string;
  created_at: string;
  user_id: string;
  commenter_name: string;
}

interface TaskCommentsProps {
  taskId: string;
}

export function TaskComments({ taskId }: TaskCommentsProps) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [commentCount, setCommentCount] = useState(0);

  // Fetch count on mount
  useEffect(() => {
    fetchCount();
  }, [taskId]);

  // Fetch full comments when expanded
  useEffect(() => {
    if (isOpen) fetchComments();
  }, [isOpen, taskId]);

  const fetchCount = async () => {
    const { count } = await supabase
      .from('task_comments')
      .select('id', { count: 'exact', head: true })
      .eq('task_id', taskId);
    setCommentCount(count || 0);
  };

  const fetchComments = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('task_comments')
        .select('id, comment_text, created_at, user_id')
        .eq('task_id', taskId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(c => c.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', userIds);

        const nameMap = new Map((profiles || []).map(p => [p.user_id, p.name]));

        setComments(data.map(c => ({
          ...c,
          commenter_name: nameMap.get(c.user_id) || 'Unknown'
        })));
      } else {
        setComments([]);
      }
    } catch (err) {
      console.error('Error fetching comments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!newComment.trim() || !user) return;
    setIsSending(true);
    try {
      const { error } = await supabase
        .from('task_comments')
        .insert({
          task_id: taskId,
          user_id: user.id,
          comment_text: newComment.trim(),
        });

      if (error) throw error;

      setNewComment('');
      await fetchComments();
      setCommentCount(prev => prev + 1);
    } catch (err: any) {
      toast.error(err.message || 'Failed to add comment');
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      const { error } = await supabase
        .from('task_comments')
        .delete()
        .eq('id', commentId);

      if (error) throw error;

      setComments(prev => prev.filter(c => c.id !== commentId));
      setCommentCount(prev => Math.max(0, prev - 1));
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete comment');
    }
  };

  return (
    <div className="w-full mt-2">
      <Button
        variant="ghost"
        size="sm"
        className="text-xs h-6 px-2 text-muted-foreground"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
        <MessageSquare className="h-3 w-3 mr-1" />
        Comments{commentCount > 0 ? ` (${commentCount})` : ''}
      </Button>

      {isOpen && (
        <div className="mt-2 ml-2 border-l-2 border-muted pl-3 space-y-2" onClick={(e) => e.stopPropagation()}>
          {isLoading ? (
            <p className="text-xs text-muted-foreground">Loading...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-muted-foreground">No comments yet</p>
          ) : (
            <div className="space-y-2">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2 text-xs">
                  <div className="flex-1">
                    <span className="font-medium text-foreground">{c.commenter_name}</span>
                    <span className="text-muted-foreground ml-1.5">
                      {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                    </span>
                    <p className="text-foreground/80 mt-0.5">{c.comment_text}</p>
                  </div>
                  {c.user_id === user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 text-destructive hover:text-destructive shrink-0"
                      onClick={() => handleDelete(c.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <Input
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleAdd()}
              className="h-7 text-xs"
            />
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 shrink-0"
              disabled={!newComment.trim() || isSending}
              onClick={handleAdd}
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Sparkles, Send, Mic, MicOff, Clock, Loader2, Check, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { TargetUserSelector } from './TargetUserSelector';
import { useAuth } from '@/contexts/AuthContext';

interface ParsedTask {
  title: string;
  description: string;
  task_type: string;
  scheduled_time: string;
  estimated_duration_minutes: number;
  priority: number;
}

interface AIPlannerChatProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPlanGenerated: (tasks: ParsedTask[]) => void;
}

const EXAMPLE_PROMPTS = [
  "10 leads from M0 pool, 5 follow-ups for Period pool, coaching at 2pm",
  "Morning: 15 M0 leads. Afternoon: Upgrade pool callbacks. Break at 11am",
  "Focus on referrals today, 3 pending tickets, lunch at 12:30",
];

export function AIPlannerChat({ open, onOpenChange, onPlanGenerated }: AIPlannerChatProps) {
  const { role, user } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [parsedTasks, setParsedTasks] = useState<ParsedTask[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [targetCrmName, setTargetCrmName] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const isManager = ['team_leader', 'coach', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin', 'trainer'].includes(role);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error('Please describe your daily plan');
      return;
    }

    setIsGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-plan', {
        body: {
          prompt: prompt.trim(),
          targetUserId: targetUserId || user?.id,
          targetCrmName,
          planDate: new Date().toISOString().split('T')[0],
        }
      });

      if (error) throw error;

      if (data?.tasks && data.tasks.length > 0) {
        setParsedTasks(data.tasks);
        setShowPreview(true);
      } else {
        toast.error('Could not parse tasks from your description');
      }
    } catch (error: any) {
      console.error('Error generating plan:', error);
      toast.error(error.message || 'Failed to generate plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleConfirm = () => {
    onPlanGenerated(parsedTasks);
    handleClose();
    toast.success('Plan generated successfully!');
  };

  const handleClose = () => {
    setPrompt('');
    setParsedTasks([]);
    setShowPreview(false);
    setTargetUserId(null);
    setTargetCrmName(null);
    onOpenChange(false);
  };

  const updateTaskTime = (index: number, time: string) => {
    setParsedTasks(prev => prev.map((task, i) => 
      i === index ? { ...task, scheduled_time: time } : task
    ));
  };

  const updateTaskDuration = (index: number, duration: number) => {
    setParsedTasks(prev => prev.map((task, i) => 
      i === index ? { ...task, estimated_duration_minutes: duration } : task
    ));
  };

  const removeTask = (index: number) => {
    setParsedTasks(prev => prev.filter((_, i) => i !== index));
  };

  const toggleRecording = () => {
    // TODO: Integrate with Web Speech API for voice input
    setIsRecording(!isRecording);
    if (!isRecording) {
      toast.info('Voice recording coming soon!');
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI Plan Generator
          </DialogTitle>
          <DialogDescription>
            Describe your daily plan in natural language and AI will create structured tasks
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-4 py-4 pr-4">
            {/* Target User Selector (for managers) */}
            {isManager && (
              <TargetUserSelector
                selectedUserId={targetUserId}
                onUserSelect={(userId, crmName) => {
                  setTargetUserId(userId);
                  setTargetCrmName(crmName);
                }}
              />
            )}

            {!showPreview ? (
              <>
                {/* Prompt Input */}
                <div className="space-y-2">
                  <Label>Describe your plan</Label>
                  <div className="relative">
                    <Textarea
                      placeholder="E.g., '20 leads from pool 0 in the morning, 10 follow-ups after lunch, coaching session at 3pm for 30 minutes'"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={4}
                      className="pr-12"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 bottom-2"
                      onClick={toggleRecording}
                    >
                      {isRecording ? (
                        <MicOff className="h-4 w-4 text-destructive" />
                      ) : (
                        <Mic className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Example Prompts */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Quick examples:</Label>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_PROMPTS.map((example, idx) => (
                      <Badge
                        key={idx}
                        variant="outline"
                        className="cursor-pointer hover:bg-accent"
                        onClick={() => setPrompt(example)}
                      >
                        {example.length > 40 ? example.slice(0, 40) + '...' : example}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Generate Button */}
                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating || !prompt.trim()}
                  className="w-full"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Generate Plan
                    </>
                  )}
                </Button>
              </>
            ) : (
              <>
                {/* Task Preview */}
                <div className="space-y-3">
                  <Label>Generated Tasks ({parsedTasks.length})</Label>
                  {parsedTasks.map((task, index) => (
                    <div
                      key={index}
                      className="p-3 border rounded-lg space-y-2"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{task.title}</p>
                          {task.description && (
                            <p className="text-sm text-muted-foreground">{task.description}</p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => removeTask(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <Input
                            type="time"
                            value={task.scheduled_time}
                            onChange={(e) => updateTaskTime(index, e.target.value)}
                            className="w-32 h-8"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">Duration:</span>
                          <Input
                            type="number"
                            value={task.estimated_duration_minutes}
                            onChange={(e) => updateTaskDuration(index, parseInt(e.target.value) || 30)}
                            className="w-20 h-8"
                            min={5}
                            max={480}
                          />
                          <span className="text-sm text-muted-foreground">min</span>
                        </div>
                        <Badge variant="outline">{task.task_type.replace('_', ' ')}</Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowPreview(false)}
                    className="flex-1"
                  >
                    Edit Prompt
                  </Button>
                  <Button
                    onClick={handleConfirm}
                    disabled={parsedTasks.length === 0}
                    className="flex-1"
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Confirm Plan
                  </Button>
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

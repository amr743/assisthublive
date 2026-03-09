import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Send, Volume2, Image as ImageIcon, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AIAnalysisReport } from '@/components/monitor/AIAnalysisReport';
import { toast } from '@/hooks/use-toast';

interface AuditDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  auditId: string | null;
  coachingTicketId?: string | null;
  onClosed?: () => void;
}

interface AuditDetail {
  id: string;
  audio_url: string | null;
  remark_screenshot_url: string | null;
  ai_analysis: any;
  transcript: string | null;
  scorecard_data: any;
  overall_score: number | null;
  status: string;
  created_at: string;
}

export function AuditDetailDialog({
  open,
  onOpenChange,
  auditId,
  coachingTicketId,
  onClosed,
}: AuditDetailDialogProps) {
  const [audit, setAudit] = useState<AuditDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [remark, setRemark] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [audioSignedUrl, setAudioSignedUrl] = useState<string | null>(null);
  const [screenshotSignedUrl, setScreenshotSignedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (open && auditId) {
      fetchAudit(auditId);
    } else {
      setAudit(null);
      setRemark('');
      setAudioSignedUrl(null);
      setScreenshotSignedUrl(null);
    }
  }, [open, auditId]);

  const fetchAudit = async (id: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('call_audits')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      setAudit(data);

      // Generate signed URLs for private bucket files
      if (data.audio_url) {
        const { data: signedData } = await supabase.storage
          .from('call-recordings')
          .createSignedUrl(data.audio_url, 3600);
        if (signedData) setAudioSignedUrl(signedData.signedUrl);
      }

      if (data.remark_screenshot_url) {
        const { data: signedData } = await supabase.storage
          .from('audit-uploads')
          .createSignedUrl(data.remark_screenshot_url, 3600);
        if (signedData) setScreenshotSignedUrl(signedData.signedUrl);
      }
    } catch (error) {
      console.error('Error fetching audit:', error);
      toast({ title: 'Failed to load audit details', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitClose = async () => {
    if (!coachingTicketId) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('coaching_tickets')
        .update({
          status: 'closed' as any,
          completed_at: new Date().toISOString(),
          // Store remark in coaching_points JSON as closure_remark
          coaching_points: audit
            ? [...((audit.ai_analysis?.coaching_recommendations as any[]) || []), { closure_remark: remark }]
            : [{ closure_remark: remark }],
        })
        .eq('id', coachingTicketId);

      if (error) throw error;

      toast({ title: 'Coaching ticket closed', description: 'Remark saved and ticket marked as closed.' });
      onOpenChange(false);
      onClosed?.();
    } catch (error: any) {
      console.error('Error closing ticket:', error);
      toast({ title: 'Failed to close ticket', description: error.message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Audit Details {audit?.id ? `#${audit.id.slice(0, 8)}` : ''}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !audit ? (
          <p className="text-center text-muted-foreground py-8">No audit data found.</p>
        ) : (
          <ScrollArea className="max-h-[75vh] pr-4">
            <div className="space-y-6">
              {/* Audio Player */}
              {audioSignedUrl && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Volume2 className="h-4 w-4" />
                      Call Recording
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <audio controls className="w-full" src={audioSignedUrl}>
                      Your browser does not support the audio element.
                    </audio>
                  </CardContent>
                </Card>
              )}

              {/* Remark Screenshot */}
              {screenshotSignedUrl && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <ImageIcon className="h-4 w-4" />
                      Remark Screenshot
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <img
                      src={screenshotSignedUrl}
                      alt="Remark screenshot"
                      className="w-full rounded-lg border max-h-[400px] object-contain"
                    />
                  </CardContent>
                </Card>
              )}

              {/* AI Analysis Report */}
              {audit.ai_analysis && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Call Analysis Report</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AIAnalysisReport analysis={audit.ai_analysis as any} />
                  </CardContent>
                </Card>
              )}

              {/* Score */}
              {audit.overall_score != null && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Overall Score:</span>
                  <Badge variant={audit.overall_score >= 75 ? 'default' : 'destructive'}>
                    {audit.overall_score}%
                  </Badge>
                </div>
              )}

              {/* Remark + Submit (only if coaching ticket provided) */}
              {coachingTicketId && (
                <Card className="border-primary/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Close Coaching Ticket</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="closure-remark">Remark</Label>
                      <Textarea
                        id="closure-remark"
                        placeholder="Write your closing remark..."
                        value={remark}
                        onChange={(e) => setRemark(e.target.value)}
                        rows={3}
                      />
                    </div>
                    <Button
                      onClick={handleSubmitClose}
                      disabled={isSubmitting || !remark.trim()}
                      className="w-full"
                    >
                      {isSubmitting ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Closing...</>
                      ) : (
                        <><Send className="h-4 w-4 mr-2" /> Submit & Close Ticket</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}

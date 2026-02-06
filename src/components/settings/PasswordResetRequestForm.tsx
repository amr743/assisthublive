import { useState, useEffect } from 'react';
import { KeyRound, Send, Clock, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/hooks/useTranslation';
import { useDateFormatter } from '@/hooks/useDateFormatter';
import { toast } from 'sonner';

interface PasswordResetRequest {
  id: string;
  status: string;
  reason: string | null;
  admin_notes: string | null;
  created_at: string;
  approved_at: string | null;
  denied_at: string | null;
}

export function PasswordResetRequestForm() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { formatDateTime } = useDateFormatter();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [existingRequest, setExistingRequest] = useState<PasswordResetRequest | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadExistingRequest();
    }
  }, [user?.id]);

  const loadExistingRequest = async () => {
    if (!user?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('password_reset_requests')
        .select('*')
        .eq('user_id', user.id)
        .in('status', ['pending'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setExistingRequest(data);
    } catch (error) {
      console.error('Error loading request:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user?.id) return;
    
    setSubmitting(true);
    try {
      // Create request in database
      const { data: request, error: dbError } = await supabase
        .from('password_reset_requests')
        .insert({
          user_id: user.id,
          requested_by: user.id,
          reason: reason || null,
          status: 'pending',
        })
        .select()
        .single();

      if (dbError) throw dbError;

      // Call edge function to notify admins
      const { error: funcError } = await supabase.functions.invoke('request-password-reset', {
        body: { 
          requestId: request.id,
          userId: user.id,
          reason: reason || null,
        },
      });

      if (funcError) {
        console.error('Error notifying admins:', funcError);
        // Don't fail the request, just log the error
      }

      toast.success('Password reset request submitted');
      setExistingRequest(request);
      setReason('');
    } catch (error: any) {
      console.error('Error submitting request:', error);
      toast.error(error.message || 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-warning border-warning"><Clock className="h-3 w-3 mr-1" />{t('status.pending', 'Pending')}</Badge>;
      case 'approved':
        return <Badge variant="outline" className="text-success border-success"><CheckCircle2 className="h-3 w-3 mr-1" />{t('status.approved', 'Approved')}</Badge>;
      case 'denied':
        return <Badge variant="outline" className="text-destructive border-destructive"><XCircle className="h-3 w-3 mr-1" />{t('status.denied', 'Denied')}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary" />
          <CardTitle>{t('passwordReset.title', 'Password Reset Request')}</CardTitle>
        </div>
        <CardDescription>
          {t('passwordReset.description', 'Submit a request to reset your password')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {existingRequest ? (
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertDescription>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">
                    {t('passwordReset.pending', 'Your request is pending admin approval')}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Submitted: {formatDateTime(existingRequest.created_at)}
                  </p>
                  {existingRequest.reason && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Reason: {existingRequest.reason}
                    </p>
                  )}
                </div>
                {getStatusBadge(existingRequest.status)}
              </div>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="space-y-2">
              <Label>{t('passwordReset.reason', 'Reason (Optional)')}</Label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('passwordReset.reasonPlaceholder', 'Why do you need to reset your password?')}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                Your request will be sent to administrators for approval. Once approved, a new temporary password will be sent to your registered email.
              </p>
            </div>
            
            <Button 
              onClick={handleSubmit} 
              disabled={submitting}
              className="w-full"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              {t('passwordReset.submit', 'Submit Request')}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

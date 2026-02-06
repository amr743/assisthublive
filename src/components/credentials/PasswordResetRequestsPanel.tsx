import { useState, useEffect } from 'react';
import { KeyRound, Check, X, Clock, User, Mail, Calendar, Loader2, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/hooks/useTranslation';
import { useDateFormatter } from '@/hooks/useDateFormatter';
import { toast } from 'sonner';

interface PasswordResetRequest {
  id: string;
  user_id: string;
  requested_by: string;
  status: string;
  reason: string | null;
  admin_notes: string | null;
  created_at: string;
  approved_at: string | null;
  denied_at: string | null;
  expires_at: string | null;
  user_profile?: {
    name: string;
    email: string;
    crm_name: string | null;
    gmail_email: string | null;
  };
}

export function PasswordResetRequestsPanel() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { formatDateTime } = useDateFormatter();
  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<PasswordResetRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [dialogAction, setDialogAction] = useState<'approve' | 'deny' | null>(null);

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('password_reset_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch user profiles for each request
      const requestsWithProfiles = await Promise.all(
        (data || []).map(async (request) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('name, email, crm_name, gmail_email')
            .eq('user_id', request.user_id)
            .single();
          
          return { ...request, user_profile: profile || undefined };
        })
      );

      setRequests(requestsWithProfiles);
    } catch (error) {
      console.error('Error loading requests:', error);
      toast.error('Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest || !user?.id) return;
    
    setProcessing(selectedRequest.id);
    try {
      // Update request status
      const { error: updateError } = await supabase
        .from('password_reset_requests')
        .update({
          status: 'approved',
          approved_by: user.id,
          approved_at: new Date().toISOString(),
          admin_notes: adminNotes || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedRequest.id);

      if (updateError) throw updateError;

      // Call create-user-credentials to reset password
      const { error: resetError } = await supabase.functions.invoke('create-user-credentials', {
        body: {
          email: selectedRequest.user_profile?.email,
          name: selectedRequest.user_profile?.name,
          crm_name: selectedRequest.user_profile?.crm_name,
          role: 'agent', // Keep existing role
          gmail_email: selectedRequest.user_profile?.gmail_email,
          skip_role_assignment: true,
        },
      });

      if (resetError) {
        console.error('Password reset error:', resetError);
        toast.error('Request approved but password reset failed. Please reset manually.');
      } else {
        toast.success('Request approved and password reset');
      }

      setDialogAction(null);
      setSelectedRequest(null);
      setAdminNotes('');
      loadRequests();
    } catch (error: any) {
      console.error('Error approving request:', error);
      toast.error(error.message || 'Failed to approve request');
    } finally {
      setProcessing(null);
    }
  };

  const handleDeny = async () => {
    if (!selectedRequest || !user?.id) return;
    
    setProcessing(selectedRequest.id);
    try {
      const { error } = await supabase
        .from('password_reset_requests')
        .update({
          status: 'denied',
          approved_by: user.id,
          denied_at: new Date().toISOString(),
          admin_notes: adminNotes || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedRequest.id);

      if (error) throw error;

      toast.success('Request denied');
      setDialogAction(null);
      setSelectedRequest(null);
      setAdminNotes('');
      loadRequests();
    } catch (error: any) {
      console.error('Error denying request:', error);
      toast.error(error.message || 'Failed to deny request');
    } finally {
      setProcessing(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-warning border-warning"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case 'approved':
        return <Badge variant="outline" className="text-success border-success"><Check className="h-3 w-3 mr-1" />Approved</Badge>;
      case 'denied':
        return <Badge variant="outline" className="text-destructive border-destructive"><X className="h-3 w-3 mr-1" />Denied</Badge>;
      case 'expired':
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Expired</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const processedRequests = requests.filter(r => r.status !== 'pending');

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>{t('passwordReset.adminPanel', 'Password Reset Requests')}</CardTitle>
              <CardDescription>
                Review and approve user password reset requests
              </CardDescription>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={loadRequests} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : pendingRequests.length === 0 && processedRequests.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {t('passwordReset.noRequests', 'No pending requests')}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Pending Requests */}
            {pendingRequests.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-warning" />
                  Pending Requests ({pendingRequests.length})
                </h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Requested</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <div className="font-medium">{request.user_profile?.name || 'Unknown'}</div>
                              <div className="text-xs text-muted-foreground">{request.user_profile?.crm_name}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{request.user_profile?.email}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {request.reason || 'Not specified'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{formatDateTime(request.created_at)}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => {
                                setSelectedRequest(request);
                                setDialogAction('approve');
                              }}
                              disabled={processing === request.id}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setSelectedRequest(request);
                                setDialogAction('deny');
                              }}
                              disabled={processing === request.id}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Deny
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Processed Requests History */}
            {processedRequests.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Request History</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Requested</TableHead>
                      <TableHead>Processed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {processedRequests.slice(0, 10).map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div className="font-medium">{request.user_profile?.name || 'Unknown'}</div>
                        </TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell className="text-sm">{formatDateTime(request.created_at)}</TableCell>
                        <TableCell className="text-sm">
                          {formatDateTime(request.approved_at || request.denied_at || '')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}

        {/* Approve/Deny Dialog */}
        <Dialog open={dialogAction !== null} onOpenChange={() => setDialogAction(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {dialogAction === 'approve' ? 'Approve Password Reset' : 'Deny Password Reset'}
              </DialogTitle>
              <DialogDescription>
                {dialogAction === 'approve' 
                  ? 'This will generate a new temporary password and send it to the user\'s email.'
                  : 'The user will be notified that their request was denied.'}
              </DialogDescription>
            </DialogHeader>
            
            {selectedRequest && (
              <div className="py-4 space-y-4">
                <div className="p-3 bg-muted rounded-lg">
                  <div className="text-sm">
                    <strong>User:</strong> {selectedRequest.user_profile?.name}
                  </div>
                  <div className="text-sm">
                    <strong>Email:</strong> {selectedRequest.user_profile?.email}
                  </div>
                  {selectedRequest.reason && (
                    <div className="text-sm mt-2">
                      <strong>Reason:</strong> {selectedRequest.reason}
                    </div>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label>Admin Notes (Optional)</Label>
                  <Textarea
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Add notes for this decision..."
                    rows={2}
                  />
                </div>
              </div>
            )}
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogAction(null)}>
                Cancel
              </Button>
              <Button
                variant={dialogAction === 'approve' ? 'default' : 'destructive'}
                onClick={dialogAction === 'approve' ? handleApprove : handleDeny}
                disabled={processing !== null}
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : null}
                {dialogAction === 'approve' ? 'Approve & Reset Password' : 'Deny Request'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

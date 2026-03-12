import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, Shield, Trash2, Phone, Clock, Edit2, Save, X, Download, Users, Filter } from 'lucide-react';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';

interface FollowUpEntry {
  id: string;
  customer_phone: string;
  customer_name: string | null;
  student_id: string | null;
  submitted_by: string;
  submitted_by_crm_name: string | null;
  follow_up_time: string | null;
  follow_up_status: string | null;
  disposition: string;
  updated_by: string | null;
  updated_by_crm_name: string | null;
  referral_status: string | null;
  created_at: string;
  updated_at: string;
}

interface AccessGrant {
  id: string;
  granted_to_crm_name: string;
  granted_to_user_id: string | null;
  granted_by: string;
  created_at: string;
}

export function ReferralFollowUpBank() {
  const { user, role, profile } = useAuth();
  const crmName = profile?.crm_name;
  const [myEntries, setMyEntries] = useState<FollowUpEntry[]>([]);
  const [teamEntries, setTeamEntries] = useState<FollowUpEntry[]>([]);
  const [accessGrants, setAccessGrants] = useState<AccessGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<{ follow_up_time: string; follow_up_status: string; disposition: string }>({ follow_up_time: '', follow_up_status: '', disposition: 'pending' });
  const [activeTab, setActiveTab] = useState('my');

  // New entry form
  const [newPhone, setNewPhone] = useState('');
  const [newName, setNewName] = useState('');
  const [newStudentId, setNewStudentId] = useState('');

  // Access grant form
  const [grantCrmName, setGrantCrmName] = useState('');

  const [canEdit, setCanEdit] = useState(false);
  const [hasGrantedAccess, setHasGrantedAccess] = useState(false);

  // CRM name filter
  const [crmFilter, setCrmFilter] = useState('all');

  const isManager = ['team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role);
  const hasTeamView = isManager || hasGrantedAccess;

  useEffect(() => {
    fetchEntries();
    if (isManager) {
      fetchAccessGrants();
      fetchTeamEntries();
    }
    checkEditAccess();
  }, [user?.id]);

  // When granted access is detected, fetch team entries
  useEffect(() => {
    if (hasGrantedAccess && !isManager) {
      fetchTeamEntriesForGrantedUser();
    }
  }, [hasGrantedAccess]);

  const checkEditAccess = async () => {
    if (!user?.id) return;
    if (isManager) { setCanEdit(true); return; }
    
    const { data } = await supabase
      .from('referral_followup_access')
      .select('id, granted_by')
      .ilike('granted_to_crm_name', crmName || '__none__')
      .limit(1);
    
    const hasAccess = (data && data.length > 0) || false;
    setCanEdit(hasAccess);
    setHasGrantedAccess(hasAccess);
  };

  const fetchTeamEntriesForGrantedUser = async () => {
    if (!user?.id) return;

    // Look up the granting TL's team_id
    const { data: accessData } = await supabase
      .from('referral_followup_access')
      .select('granted_by')
      .ilike('granted_to_crm_name', crmName || '__none__')
      .limit(1);

    if (!accessData || accessData.length === 0) return;
    const granterId = accessData[0].granted_by;

    // Get the granter's team_id
    const { data: granterProfile } = await supabase
      .from('profiles')
      .select('team_id')
      .eq('user_id', granterId)
      .limit(1);

    const teamId = granterProfile?.[0]?.team_id;
    if (!teamId) return;

    // Get team member IDs and fetch their entries
    const { data: memberIds } = await supabase.rpc('get_team_member_ids', { _team_id: teamId });
    if (!memberIds || memberIds.length === 0) return;

    const { data, error } = await supabase
      .from('referral_followup_bank')
      .select('*')
      .in('submitted_by', memberIds)
      .order('created_at', { ascending: false });

    if (!error && data) setTeamEntries(data as FollowUpEntry[]);
  };

  const fetchEntries = async () => {
    if (!user?.id) return;
    setLoading(true);

    // All users see their own entries
    const { data, error } = await supabase
      .from('referral_followup_bank')
      .select('*')
      .eq('submitted_by', user.id)
      .order('created_at', { ascending: false });
    
    if (error) { toast.error('Failed to load entries'); console.error(error); }
    else setMyEntries((data as FollowUpEntry[]) || []);
    setLoading(false);
  };

  const fetchTeamEntries = async () => {
    if (!user?.id || !profile?.team_id) return;

    // Get team member IDs
    const { data: memberIds } = await supabase.rpc('get_team_member_ids', { _team_id: profile.team_id });
    if (!memberIds || memberIds.length === 0) return;

    const { data, error } = await supabase
      .from('referral_followup_bank')
      .select('*')
      .in('submitted_by', memberIds)
      .order('created_at', { ascending: false });

    if (!error && data) setTeamEntries(data as FollowUpEntry[]);
  };

  const fetchAccessGrants = async () => {
    const { data } = await supabase
      .from('referral_followup_access')
      .select('*')
      .order('created_at', { ascending: false });
    setAccessGrants((data as AccessGrant[]) || []);
  };

  const handleSubmitEntry = async () => {
    if (!newPhone.trim()) { toast.error('Phone number is required'); return; }
    if (!user?.id) return;
    setSubmitting(true);

    const { error } = await supabase.from('referral_followup_bank').insert({
      customer_phone: newPhone.trim(),
      customer_name: newName.trim() || null,
      student_id: newStudentId.trim() || null,
      submitted_by: user.id,
      submitted_by_crm_name: crmName || null,
    });

    if (error) { toast.error('Failed to submit entry'); console.error(error); }
    else {
      toast.success('Referral follow-up entry submitted');
      setNewPhone(''); setNewName(''); setNewStudentId('');
      fetchEntries();
      if (isManager) fetchTeamEntries();
    }
    setSubmitting(false);
  };

  const startEdit = (entry: FollowUpEntry) => {
    setEditingId(entry.id);
    setEditData({
      follow_up_time: entry.follow_up_time ? format(new Date(entry.follow_up_time), "yyyy-MM-dd'T'HH:mm") : '',
      follow_up_status: entry.follow_up_status || '',
      disposition: entry.disposition || 'pending',
    });
  };

  const saveEdit = async () => {
    if (!editingId || !user?.id) return;
    const { error } = await supabase.from('referral_followup_bank').update({
      follow_up_time: editData.follow_up_time ? new Date(editData.follow_up_time).toISOString() : null,
      follow_up_status: editData.follow_up_status || null,
      disposition: editData.disposition,
      updated_by: user.id,
      updated_by_crm_name: crmName || null,
    }).eq('id', editingId);

    if (error) { toast.error('Failed to update entry'); console.error(error); }
    else { toast.success('Entry updated'); setEditingId(null); fetchEntries(); if (isManager) fetchTeamEntries(); }
  };

  const handleGrantAccess = async () => {
    if (!grantCrmName.trim() || !user?.id) return;

    const { data: profileData } = await supabase
      .from('profiles')
      .select('user_id')
      .ilike('crm_name', grantCrmName.trim())
      .limit(1);

    const { error } = await supabase.from('referral_followup_access').insert({
      granted_to_crm_name: grantCrmName.trim(),
      granted_to_user_id: profileData?.[0]?.user_id || null,
      granted_by: user.id,
    });

    if (error) {
      if (error.code === '23505') toast.error('Access already granted to this CRM name');
      else { toast.error('Failed to grant access'); console.error(error); }
    } else {
      toast.success(`Edit access granted to ${grantCrmName}`);
      setGrantCrmName('');
      fetchAccessGrants();
    }
  };

  const handleRevokeAccess = async (id: string) => {
    const { error } = await supabase.from('referral_followup_access').delete().eq('id', id);
    if (error) toast.error('Failed to revoke access');
    else { toast.success('Access revoked'); fetchAccessGrants(); }
  };

  const dispositionColor = (d: string) => {
    switch (d) {
      case 'interested': return 'default';
      case 'not_interested': return 'secondary';
      case 'dead_case': return 'destructive';
      default: return 'outline';
    }
  };

  const dispositionLabel = (d: string) => {
    switch (d) {
      case 'interested': return 'Interested';
      case 'not_interested': return 'Not Interested';
      case 'dead_case': return 'Dead Case';
      default: return 'Pending';
    }
  };

  const statusLabel = (s: string | null) => {
    if (s === 'paid') return 'Paid';
    if (s === 'showed_up') return 'Showed Up';
    return '';
  };

  const handleExportReport = (entries: FollowUpEntry[]) => {
    if (entries.length === 0) { toast.error('No entries to export'); return; }
    const rows = entries.map((e) => ({
      'Phone': e.customer_phone,
      'Customer Name': e.customer_name || '',
      'Student ID': e.student_id || '',
      'Submitted By': e.submitted_by_crm_name || '',
      'Status': statusLabel(e.referral_status),
      'Follow-Up Time': e.follow_up_time ? format(new Date(e.follow_up_time), 'yyyy-MM-dd HH:mm') : '',
      'Follow-Up Status': e.follow_up_status || '',
      'Disposition': dispositionLabel(e.disposition),
      'Updated By': e.updated_by_crm_name || '',
      'Submitted At': format(new Date(e.created_at), 'yyyy-MM-dd HH:mm'),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Referral Follow Up Bank');
    XLSX.writeFile(wb, `Referral_FollowUp_Bank_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
    toast.success('Report exported');
  };

  const renderEntriesTable = (entries: FollowUpEntry[], showSubmittedBy: boolean) => {
    // Apply CRM filter
    const filteredEntries = crmFilter === 'all' ? entries : entries.filter(e => e.submitted_by_crm_name === crmFilter);
    // Get unique CRM names for filter
    const uniqueCrmNames = [...new Set(entries.map(e => e.submitted_by_crm_name).filter(Boolean))] as string[];

    return (
    <div className="space-y-3">
      {showSubmittedBy && uniqueCrmNames.length > 1 && (
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={crmFilter} onValueChange={setCrmFilter}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Filter by CRM Name" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All CRM Names</SelectItem>
              {uniqueCrmNames.sort().map(name => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {crmFilter !== 'all' && (
            <Badge variant="secondary" className="text-xs">{filteredEntries.length} entries</Badge>
          )}
        </div>
      )}
      <div className="overflow-auto max-h-[600px]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Phone</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Student ID</TableHead>
            {showSubmittedBy && <TableHead>Submitted By</TableHead>}
            <TableHead>Status</TableHead>
            <TableHead>Follow-Up Time</TableHead>
            <TableHead>Follow-Up Status</TableHead>
            <TableHead>Disposition</TableHead>
            <TableHead>Updated By</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredEntries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell className="font-mono">{entry.customer_phone}</TableCell>
              <TableCell>{entry.customer_name || '-'}</TableCell>
              <TableCell>{entry.student_id || '-'}</TableCell>
              {showSubmittedBy && <TableCell>{entry.submitted_by_crm_name || 'Unknown'}</TableCell>}
              <TableCell>
                {entry.referral_status === 'paid' && <Badge className="bg-green-600 text-white hover:bg-green-700">Paid</Badge>}
                {entry.referral_status === 'showed_up' && <Badge className="bg-blue-600 text-white hover:bg-blue-700">Showed Up</Badge>}
                {!entry.referral_status && <span className="text-muted-foreground">-</span>}
              </TableCell>

              {editingId === entry.id ? (
                <>
                  <TableCell>
                    <Input
                      type="datetime-local"
                      value={editData.follow_up_time}
                      onChange={(e) => setEditData(prev => ({ ...prev, follow_up_time: e.target.value }))}
                      className="w-[200px]"
                    />
                  </TableCell>
                  <TableCell>
                    <Textarea
                      value={editData.follow_up_status}
                      onChange={(e) => setEditData(prev => ({ ...prev, follow_up_status: e.target.value }))}
                      placeholder="Remarks..."
                      className="min-w-[180px] min-h-[60px]"
                    />
                  </TableCell>
                  <TableCell>
                    <Select value={editData.disposition} onValueChange={(v) => setEditData(prev => ({ ...prev, disposition: v }))}>
                      <SelectTrigger className="w-[160px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="interested">Interested</SelectItem>
                        <SelectItem value="not_interested">Not Interested</SelectItem>
                        <SelectItem value="dead_case">Dead Case</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>{entry.updated_by_crm_name || '-'}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button size="sm" variant="default" onClick={saveEdit}>
                        <Save className="h-3 w-3 mr-1" /> Confirm
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                        <X className="h-3 w-3 mr-1" /> Cancel
                      </Button>
                    </div>
                  </TableCell>
                </>
              ) : (
                <>
                  <TableCell>{entry.follow_up_time ? format(new Date(entry.follow_up_time), 'MMM dd, yyyy HH:mm') : '-'}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{entry.follow_up_status || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={dispositionColor(entry.disposition)}>{dispositionLabel(entry.disposition)}</Badge>
                  </TableCell>
                  <TableCell>{entry.updated_by_crm_name || '-'}</TableCell>
                  <TableCell>
                    {(hasTeamView || entry.submitted_by === user?.id) && (
                      <Button size="sm" variant="ghost" onClick={() => startEdit(entry)}>
                        <Edit2 className="h-3 w-3" />
                      </Button>
                    )}
                  </TableCell>
                </>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
    </div>
  );
  };

  const currentEntries = activeTab === 'team' ? teamEntries : myEntries;

  return (
    <div className="space-y-6">
      {/* Submit New Entry */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            Submit Referral Follow-Up
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label>Phone Number *</Label>
              <Input placeholder="e.g. +1234567890" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
            </div>
            <div>
              <Label>Customer Name</Label>
              <Input placeholder="Optional" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div>
              <Label>Student ID</Label>
              <Input placeholder="Optional" value={newStudentId} onChange={(e) => setNewStudentId(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button onClick={handleSubmitEntry} disabled={submitting} className="w-full">
                <Plus className="h-4 w-4 mr-2" />
                Submit
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Access Management for TL+ */}
      {isManager && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Edit Access Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-3">
              <Input
                placeholder="Enter CRM name to grant edit access..."
                value={grantCrmName}
                onChange={(e) => setGrantCrmName(e.target.value)}
                className="max-w-sm"
              />
              <Button onClick={handleGrantAccess} disabled={!grantCrmName.trim()}>
                <Plus className="h-4 w-4 mr-2" /> Grant Access
              </Button>
            </div>
            {accessGrants.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {accessGrants.map((g) => (
                  <Badge key={g.id} variant="secondary" className="gap-1 py-1 px-3">
                    {g.granted_to_crm_name}
                    <button onClick={() => handleRevokeAccess(g.id)} className="ml-1 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Entries Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Referral Follow-Up Entries
            <Badge variant="outline" className="ml-2">{currentEntries.length}</Badge>
          </CardTitle>
          {hasTeamView && currentEntries.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => handleExportReport(currentEntries)}>
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {hasTeamView ? (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="mb-4">
                <TabsTrigger value="my">
                  <Phone className="h-4 w-4 mr-2" />
                  My Entries ({myEntries.length})
                </TabsTrigger>
                <TabsTrigger value="team">
                  <Users className="h-4 w-4 mr-2" />
                  Team Entries ({teamEntries.length})
                </TabsTrigger>
              </TabsList>
              <TabsContent value="my">
                {loading ? (
                  <p className="text-muted-foreground text-center py-8">Loading...</p>
                ) : myEntries.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No entries yet.</p>
                ) : renderEntriesTable(myEntries, false)}
              </TabsContent>
              <TabsContent value="team">
                {teamEntries.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No team entries found.</p>
                ) : renderEntriesTable(teamEntries, true)}
              </TabsContent>
            </Tabs>
          ) : (
            <>
              {loading ? (
                <p className="text-muted-foreground text-center py-8">Loading...</p>
              ) : myEntries.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No entries yet. Submit the first referral follow-up above.</p>
              ) : renderEntriesTable(myEntries, false)}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

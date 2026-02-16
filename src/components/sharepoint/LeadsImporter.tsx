import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Users, RefreshCw, Download, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useFileParser, type ParseDiagnostics } from '@/hooks/useFileParser';

interface LeadRecord {
  student_id: string;
  student_name?: string;
  cm_name?: string;
  team_name?: string;
  class_consumption_this_month?: number;
  class_consumption_total?: number;
  cards_remaining?: number;
  pool_category?: string;
  follow_up_status?: string;
  last_contact_date?: string;
  student_level?: string;
  fixed_status?: string;
}

interface ImportResult {
  total: number;
  imported: number;
  updated: number;
  failed: number;
  removed: number;
  profilesCreated: number;
  profilesUpdated: number;
  profilesReassigned: number;
  profilesExpired: number;
  errors: string[];
}

// Normalize: lowercase, strip spaces/underscores/parens/special chars/newlines
const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');

const findValue = (row: Record<string, any>, keys: string[]) => {
  for (const key of keys) {
    const normKey = normalize(key);
    const found = Object.keys(row).find(k => normalize(k) === normKey);
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  return undefined;
};

function parseExcelData(data: Record<string, any>[]): LeadRecord[] {
  return data.map(row => {
    const consumption = parseFloat(findValue(row, [
      'classconsumptionthismonth',
      'class_consumption_this_month',
      'classconsumptionlastmonth',
      'class_consumption_last_month',
      'Class consumption this month',
      'Class consumption last month',
    ]) || '0') || 0;

    const cardsRemaining = parseFloat(findValue(row, [
      'totalnumberofcards', 'Total number of cards',
      'cardsremaining', 'cards_remaining', 'remainingcards',
      'classconsumptiontotal', 'class_consumption_total', 'totalconsumption',
    ]) || '0') || 0;

    const poolCategory = consumption === 0 ? 'Pool 0' : consumption <= 7 ? 'Pool 1-7' : 'Pool 8+';

    return {
      student_id: String(findValue(row, ['studentid', 'student_id', 'id', 'sid', 'Student ID']) || '').trim(),
      student_name: findValue(row, ['studentname', 'student_name', 'name', 'Student Name']),
      cm_name: findValue(row, [
        'thelastcurrentnameofthelpemployeeassigned',
        'The last (current) name of the LP employee assigned',
        'cmname', 'cm_name', 'crm', 'crmname', 'agent',
        'thelastcurrentnameofthelpassigned',
        'lpemployee', 'lpname',
      ]),
      team_name: findValue(row, [
        'lastcurrentassignedlpemployeegroupname',
        'The last (current) assigned LP employee group name',
        'teamname', 'team_name', 'team',
      ]),
      class_consumption_this_month: consumption,
      class_consumption_total: cardsRemaining,
      cards_remaining: cardsRemaining,
      pool_category: poolCategory,
      follow_up_status: findValue(row, ['followupstatus', 'follow_up_status', 'status', 'followup']),
      last_contact_date: findValue(row, ['lastcontactdate', 'last_contact_date', 'lastcontact', 'lplastnotetime', 'LP Last note time']),
      student_level: findValue(row, ['studentlevel', 'student_level', 'level', 'currentlevel', 'Student level']),
      fixed_status: (() => {
        const val = findValue(row, ['fixed', 'unfixed', 'fixedunfixed', 'fixed/unfixed', 'fixstatus', 'fix_status', 'fixed_status']);
        if (!val) return undefined;
        const lower = String(val).toLowerCase().trim();
        if (lower === 'fixed' || lower === 'yes' || lower === '1') return 'fixed';
        if (lower === 'unfixed' || lower === 'no' || lower === '0') return 'unfixed';
        return lower;
      })(),
    };
  }).filter(lead => lead.student_id);
}

function downloadCSVTemplate() {
  const headers = [
    'Student ID', 'Student Name', 'Student level',
    'The last (current) name of the LP employee assigned',
    'The last (current) assigned LP employee group name',
    'Class consumption this month', 'Class consumption last month',
    'Total number of cards', 'LP Last note time',
  ];
  const csvContent = headers.join(',') + '\n';
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'leads_template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function LeadsImporter() {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewData, setPreviewData] = useState<LeadRecord[]>([]);
  const [allParsedData, setAllParsedData] = useState<LeadRecord[]>([]);
  const [parseError, setParseError] = useState<{ message: string; headers: string[] } | null>(null);
  const [fileName, setFileName] = useState('');
  const { parseFile, diagnostics, isParsing } = useFileParser();

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setResult(null);
    setProgress(0);
    setProgressLabel('');
    setParseError(null);
    setPreviewData([]);
    setAllParsedData([]);
    setFileName(file.name);

    const parsed = await parseFile(file);

    if (parsed.rowCount === 0) {
      setParseError({
        message: parsed.rawHeaders.length > 0
          ? 'No data rows detected in the file. The file has headers but no data beneath them.'
          : 'Could not detect any headers or data. The file may be empty or in an unsupported format.',
        headers: parsed.rawHeaders,
      });
      toast.error('No data rows detected');
      return;
    }

    const leads = parseExcelData(parsed.data);

    if (leads.length === 0) {
      setParseError({
        message: `Found ${parsed.rowCount} rows but no valid leads. A "Student ID" column is required.`,
        headers: parsed.rawHeaders,
      });
      toast.error('No valid leads found — missing Student ID column');
      return;
    }

    setPreviewData(leads.slice(0, 10));
    setAllParsedData(leads);
    setParseError(null);
    toast.success(`Parsed ${leads.length} leads from ${parsed.fileType.toUpperCase()} file. Ready to import.`);
  }, [parseFile]);

  const handleImport = async () => {
    if (allParsedData.length === 0) {
      toast.error('No data to import');
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setResult(null);
    const startTime = Date.now();

    const importResult: ImportResult = {
      total: allParsedData.length,
      imported: 0,
      updated: 0,
      failed: 0,
      removed: 0,
      profilesCreated: 0,
      profilesUpdated: 0,
      profilesReassigned: 0,
      profilesExpired: 0,
      errors: [],
    };

    const batchSize = 50;
    const importBatchId = crypto.randomUUID();

    // Phase 1: Import leads into leads_database (upsert by student_id)
    setProgressLabel('Importing leads...');
    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);

      for (const lead of batch) {
        try {
            const { error } = await supabase
              .from('leads_database')
              .upsert({
                student_id: lead.student_id,
                student_name: lead.student_name,
                cm_name: lead.cm_name,
                team_name: lead.team_name,
                class_consumption_this_month: lead.class_consumption_this_month,
                class_consumption_total: lead.class_consumption_total,
                cards_remaining: lead.cards_remaining ?? 0,
                pool_category: lead.pool_category,
                follow_up_status: lead.follow_up_status,
                last_contact_date: lead.last_contact_date ? new Date(lead.last_contact_date).toISOString().split('T')[0] : null,
                student_level: lead.student_level,
                fixed_status: lead.fixed_status || null,
                import_batch_id: importBatchId,
                import_date: new Date().toISOString().split('T')[0],
                updated_at: new Date().toISOString(),
              } as any, { onConflict: 'student_id' });

          if (error) {
            importResult.failed++;
            importResult.errors.push(`${lead.student_id}: ${error.message}`);
          } else {
            importResult.imported++;
          }
        } catch (err: any) {
          importResult.failed++;
          importResult.errors.push(`${lead.student_id}: ${err.message}`);
        }
      }

      setProgress(Math.round(((i + batch.length) / allParsedData.length) * 30));
    }

    // Phase 2: Smart sync — analyse CRM assignments and update customer profiles
    setProgressLabel('Analysing CRM assignments & syncing profiles...');

    // Build CRM name -> user_id lookup
    const crmToUserId = new Map<string, string>();
    const { data: profileMatches } = await supabase
      .from('profiles')
      .select('user_id, crm_name')
      .not('crm_name', 'is', null);

    if (profileMatches) {
      for (const p of profileMatches) {
        if (p.crm_name) {
          crmToUserId.set(p.crm_name.toLowerCase().trim(), p.user_id);
        }
      }
    }

    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);

      for (const lead of batch) {
        if (!lead.cm_name) continue;

        const newUserId = crmToUserId.get(lead.cm_name.toLowerCase().trim());
        if (!newUserId) continue;

        const isExpired = (lead.cards_remaining ?? lead.class_consumption_total ?? 0) === 0;

        try {
          // Check if customer profile exists for this student_id (from ANY user)
          const { data: existingProfiles } = await supabase
            .from('customers')
            .select('id, created_by, class_consumption_pct, pool_category, is_expired')
            .eq('student_id', lead.student_id);

          if (existingProfiles && existingProfiles.length > 0) {
            // Profile(s) already exist for this student_id
            const existingProfile = existingProfiles[0];

            if (existingProfile.created_by !== newUserId) {
              // LP assignment has CHANGED — reassign the customer profile to the new user
              const { error } = await supabase
                .from('customers')
                .update({
                  created_by: newUserId,
                  student_level: lead.student_level || null,
                  class_consumption_pct: lead.class_consumption_this_month ?? null,
                  pool_category: lead.pool_category || null,
                  is_expired: isExpired,
                  updated_at: new Date().toISOString(),
                } as any)
                .eq('id', existingProfile.id);

              if (!error) {
                importResult.profilesReassigned++;
                importResult.profilesUpdated++;
              }
            } else {
              // Same LP — just update the metrics (class consumption, pool, expired status)
              const { error } = await supabase
                .from('customers')
                .update({
                  student_level: lead.student_level || null,
                  class_consumption_pct: lead.class_consumption_this_month ?? null,
                  pool_category: lead.pool_category || null,
                  is_expired: isExpired,
                  updated_at: new Date().toISOString(),
                } as any)
                .eq('id', existingProfile.id);

              if (!error) importResult.profilesUpdated++;
            }

            if (isExpired) importResult.profilesExpired++;
          } else {
            // No existing profile — create a new customer profile assigned to the CRM user
            const { error } = await supabase
              .from('customers')
              .insert({
                student_id: lead.student_id,
                name: lead.student_name || `Student ${lead.student_id}`,
                age: 0,
                phone: '—',
                student_level: lead.student_level || null,
                class_consumption_pct: lead.class_consumption_this_month ?? null,
                pool_category: lead.pool_category || null,
                is_expired: isExpired,
                created_by: newUserId,
              } as any);

            if (!error) {
              importResult.profilesCreated++;
              if (isExpired) importResult.profilesExpired++;
            }
          }
        } catch (err: any) {
          console.error('Profile sync error for', lead.student_id, err.message);
        }
      }

      setProgress(30 + Math.round(((i + batch.length) / allParsedData.length) * 40));
    }

    // Phase 3: Cleanup stale leads not in today's file
    setProgressLabel('Cleaning up stale leads...');
    const uploadedStudentIds = new Set(allParsedData.map(l => l.student_id));
    try {
      let allExistingIds: string[] = [];
      let from = 0;
      const pageSize = 1000;
      while (true) {
        const { data: page } = await supabase
          .from('leads_database')
          .select('student_id')
          .range(from, from + pageSize - 1);
        if (!page || page.length === 0) break;
        allExistingIds.push(...page.map((r: any) => r.student_id));
        if (page.length < pageSize) break;
        from += pageSize;
      }

      const staleIds = allExistingIds.filter(id => !uploadedStudentIds.has(id));

      const deleteBatchSize = 100;
      for (let i = 0; i < staleIds.length; i += deleteBatchSize) {
        const batch = staleIds.slice(i, i + deleteBatchSize);
        const { error } = await supabase
          .from('leads_database')
          .delete()
          .in('student_id', batch);
        if (!error) {
          importResult.removed += batch.length;
        } else {
          console.error('Stale cleanup error:', error.message);
        }
      }
    } catch (err: any) {
      console.error('Stale leads cleanup failed:', err.message);
    }

    setProgress(95);

    // Phase 4: Log to data_flow_logs
    const elapsed = Date.now() - startTime;
    try {
      await supabase.from('data_flow_logs').insert({
        flow_name: 'leads_import',
        source_endpoint: fileName,
        destination_table: 'leads_database',
        records_count: importResult.imported,
        status: importResult.failed > 0 ? 'partial' : 'completed',
        error_message: importResult.errors.length > 0 ? importResult.errors.slice(0, 5).join('; ') : null,
        processing_time_ms: elapsed,
      });
    } catch { /* best effort */ }

    setProgress(100);
    setResult(importResult);
    setIsImporting(false);
    setProgressLabel('');

    const summaryParts = [
      `Imported ${importResult.imported} leads`,
      importResult.removed > 0 ? `Removed ${importResult.removed} stale` : null,
      `Profiles: ${importResult.profilesCreated} created, ${importResult.profilesUpdated} updated`,
      importResult.profilesReassigned > 0 ? `${importResult.profilesReassigned} reassigned to new LP` : null,
      importResult.profilesExpired > 0 ? `${importResult.profilesExpired} marked expired` : null,
    ].filter(Boolean).join('. ');

    if (importResult.failed === 0) {
      toast.success(summaryParts + '.');
    } else {
      toast.warning(`${summaryParts}. (${importResult.failed} failed)`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Leads Database Import
        </CardTitle>
        <CardDescription>
          Upload daily leads data from Excel/CSV. Customer profiles are auto-synced to assigned agents.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* File Upload */}
        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <Input
            id="leads-file"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
          <div className="flex items-center gap-2 justify-center">
            <Button
              variant="outline"
              onClick={() => document.getElementById('leads-file')?.click()}
              disabled={isImporting || isParsing}
            >
              <Upload className="mr-2 h-4 w-4" />
              {isParsing ? 'Parsing...' : 'Select File'}
            </Button>
            <Button variant="ghost" size="sm" onClick={downloadCSVTemplate}>
              <Download className="mr-2 h-4 w-4" />
              CSV Template
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Supported formats: CSV, Excel (.xlsx, .xls)
          </p>
        </div>

        {/* Diagnostics */}
        {diagnostics && !parseError && allParsedData.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
            <Info className="h-3 w-3 shrink-0" />
            <span>
              File: {diagnostics.fileName} ({diagnostics.fileType.toUpperCase()}) •
              Rows: {diagnostics.rowCount} •
              Columns: {diagnostics.rawHeaders.length}
            </span>
          </div>
        )}

        {/* Parse Error Panel */}
        {parseError && (
          <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive text-sm">{parseError.message}</p>
                {parseError.headers.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground mb-1">Headers found in the file:</p>
                    <div className="flex flex-wrap gap-1">
                      {parseError.headers.slice(0, 20).map((h, i) => (
                        <Badge key={i} variant="outline" className="text-xs font-mono">
                          {h}
                        </Badge>
                      ))}
                      {parseError.headers.length > 20 && (
                        <Badge variant="outline" className="text-xs">
                          +{parseError.headers.length - 20} more
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  Required: A column matching <strong>"Student ID"</strong> must be present.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Preview */}
        {previewData.length > 0 && !isImporting && !result && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              Preview (first {Math.min(10, allParsedData.length)} of {allParsedData.length} leads)
            </h4>
            <ScrollArea className="h-[200px] border rounded-lg">
              <div className="p-2 space-y-2">
                {previewData.map((lead, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                    <div>
                      <p className="font-medium text-sm">{lead.student_name || lead.student_id}</p>
                      <p className="text-xs text-muted-foreground">
                        ID: {lead.student_id} • LP: {lead.cm_name || 'N/A'} • Level: {lead.student_level || '—'}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline">{lead.pool_category || 'No Pool'}</Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        Consumption: {lead.class_consumption_this_month || 0}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Button
              onClick={handleImport}
              disabled={isImporting}
              className="w-full"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Import All {allParsedData.length} Leads & Sync Profiles
            </Button>
          </div>
        )}

        {/* Progress */}
        {isImporting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">
              {progressLabel} {progress}%
            </p>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.imported}</p>
                <p className="text-xs text-muted-foreground">Leads Imported</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-destructive">{result.failed}</p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent-foreground">{result.removed}</p>
                <p className="text-xs text-muted-foreground">Stale Removed</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.profilesCreated}</p>
                <p className="text-xs text-muted-foreground">Profiles Created</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-muted-foreground">{result.profilesUpdated}</p>
                <p className="text-xs text-muted-foreground">Profiles Updated</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-amber-500">{result.profilesReassigned}</p>
                <p className="text-xs text-muted-foreground">LP Reassigned</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-destructive">{result.profilesExpired}</p>
                <p className="text-xs text-muted-foreground">Expired (0 Cards)</p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="bg-destructive/10 rounded-lg p-3">
                <p className="text-sm font-medium text-destructive mb-2">Errors:</p>
                <ScrollArea className="h-[100px]">
                  {result.errors.slice(0, 10).map((err, idx) => (
                    <p key={idx} className="text-xs text-muted-foreground">{err}</p>
                  ))}
                  {result.errors.length > 10 && (
                    <p className="text-xs text-muted-foreground">
                      ...and {result.errors.length - 10} more
                    </p>
                  )}
                </ScrollArea>
              </div>
            )}

            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setResult(null);
                setPreviewData([]);
                setAllParsedData([]);
                setParseError(null);
              }}
            >
              Upload Another File
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

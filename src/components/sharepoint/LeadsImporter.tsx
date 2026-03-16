import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Users, RefreshCw, Download, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useFileParser, type ParseDiagnostics } from '@/hooks/useFileParser';

interface LeadRecord {
  student_id: string;
  student_name?: string;
  cm_name?: string;
  team_name?: string;
  class_consumption_this_month?: number;
  class_consumption_last_month?: number;
  class_consumption_total?: number;
  pool_category?: string;
  follow_up_status?: string;
  last_contact_date?: string;
  student_level?: string;
  registration_date?: string;
}

interface ImportResult {
  total: number;
  imported: number;
  updated: number;
  failed: number;
  removed: number;
  profilesRemoved: number;
  profilesCreated: number;
  profilesUpdated: number;
  errors: string[];
}

// Normalize: lowercase, strip spaces/underscores/parens/special chars/newlines
const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');

const toNumber = (value: unknown): number => {
  if (value === undefined || value === null || value === '') return 0;
  const cleaned = String(value).replace(/,/g, '').trim();
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const findValue = (row: Record<string, any>, keys: string[]) => {
  const rowKeys = Object.keys(row);

  // Priority 1: exact normalized match
  for (const key of keys) {
    const normKey = normalize(key);
    const found = rowKeys.find(k => normalize(k) === normKey);
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }

  // Priority 2: starts with
  for (const key of keys) {
    const normKey = normalize(key);
    const found = rowKeys.find(k => normalize(k).startsWith(normKey));
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }

  // Priority 3: contains
  for (const key of keys) {
    const normKey = normalize(key);
    const found = rowKeys.find(k => normalize(k).includes(normKey));
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }

  return undefined;
};

// Known fields for diagnostic matching display
const KNOWN_FIELD_PATTERNS = [
  'studentid', 'studentname', 'studentlevel', 'classconsumption', 'totalnumberofcards',
  'cmname', 'crmname', 'lpemployee', 'teamname', 'followup', 'lastcontact', 'lplastnotetime',
  'poolcategory', 'lastmonth', 'thismonth', 'registrationdate', 'regdate',
  'ccthismonth', 'cm', 'cmteam', 'totalcardsnow', 'cardonsystem', 'prebooked', 'id',
];

const isKnownHeader = (header: string) => {
  const n = normalize(header);
  return KNOWN_FIELD_PATTERNS.some(p => n.includes(p));
};

function parseExcelData(data: Record<string, any>[]): LeadRecord[] {
  // Log first row keys for debugging column matching
  if (data.length > 0) {
    const firstRow = data[0];
    const keys = Object.keys(firstRow);
    console.log('[LeadsImporter] Raw column headers:', keys);
    console.log('[LeadsImporter] First row sample:', JSON.stringify(firstRow, null, 2));
    
    // Log which key matches "last month"
    const lastMonthKey = keys.find(k => {
      const n = normalize(k);
      return n.includes('last') && n.includes('month');
    });
    console.log('[LeadsImporter] Detected "last month" column:', lastMonthKey, '→ value:', lastMonthKey ? firstRow[lastMonthKey] : 'NOT FOUND');
  }

  return data.map(row => {
    const consumption = toNumber(findValue(row, [
      'classconsumptionthismonth',
      'class_consumption_this_month',
      'Class consumption this month',
      'consumption this month',
      'CC This Month',
      'ccthismonth',
    ]));

    // Expanded variants for class_consumption_last_month
    let consumptionLastMonth = toNumber(findValue(row, [
      'classconsumptionlastmonth',
      'class_consumption_last_month',
      'Class consumption last month',
      'Consumption Last Month',
      'consumption last month',
      'last month consumption',
      'lastmonthconsumption',
      'consumptionlastmonth',
      'cclastmonth',
      'lastmonthclassconsumption',
      'classconslastmonth',
      'lastmonth',
    ]));

    // Fuzzy fallback: find any column containing "last" + "month" + ("class" or "consumption")
    if (consumptionLastMonth === 0) {
      const fuzzyKey = Object.keys(row).find(k => {
        const n = normalize(k);
        return n.includes('last') && n.includes('month') && (n.includes('class') || n.includes('consumption'));
      });
      if (fuzzyKey && row[fuzzyKey] !== undefined && row[fuzzyKey] !== '') {
        consumptionLastMonth = toNumber(row[fuzzyKey]);
      }
    }

    // Parse registration date
    const regDateRaw = findValue(row, [
      'registrationdate', 'registration_date', 'reg_date', 'Registration Date',
      'registerdate', 'register_date', 'regdate',
    ]);
    let registrationDate: string | undefined;
    if (regDateRaw) {
      let d: Date | null = null;
      const rawStr = String(regDateRaw).trim();
      console.log('[LeadsImporter] Registration date raw value:', rawStr, 'type:', typeof regDateRaw);

      // Try Excel serial number (numeric value)
      if (!isNaN(Number(rawStr)) && Number(rawStr) > 1000) {
        const serial = Number(rawStr);
        d = new Date(Math.round((serial - 25569) * 86400 * 1000));
        console.log('[LeadsImporter] Parsed as Excel serial:', d?.toISOString());
      }

      if (!d || isNaN(d.getTime())) {
        // Try YYYY/MM/DD or YYYY-MM-DD format
        const ymdMatch = rawStr.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);
        if (ymdMatch) {
          d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
          console.log('[LeadsImporter] Parsed as YYYY/MM/DD:', d?.toISOString());
        }
      }

      if (!d || isNaN(d.getTime())) {
        // Try DD-MM-YYYY or DD/MM/YYYY (4-digit year)
        const ddmmMatch = rawStr.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
        if (ddmmMatch) {
          d = new Date(Number(ddmmMatch[3]), Number(ddmmMatch[2]) - 1, Number(ddmmMatch[1]));
        }
      }

      if (!d || isNaN(d.getTime())) {
        // Try M/DD/YY or MM/DD/YY (2-digit year)
        const mdyyMatch = rawStr.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2})$/);
        if (mdyyMatch) {
          let year = Number(mdyyMatch[3]);
          year = year >= 50 ? 1900 + year : 2000 + year;
          d = new Date(year, Number(mdyyMatch[1]) - 1, Number(mdyyMatch[2]));
        }
      }

      if (!d || isNaN(d.getTime())) {
        // Fallback: native Date parse
        d = new Date(regDateRaw);
      }

      if (d && !isNaN(d.getTime()) && d.getFullYear() > 1970) {
        registrationDate = d.toISOString().split('T')[0];
      }
      console.log('[LeadsImporter] Final registration_date:', registrationDate);
    }

    // Compute pool from registration_date
    const computePool = (regDate: string | undefined): string => {
      if (!regDate) return 'UNKNOWN';
      const now = new Date();
      const reg = new Date(regDate);
      const monthsDiff = (now.getFullYear() * 12 + now.getMonth()) - (reg.getFullYear() * 12 + reg.getMonth());
      if (monthsDiff === 0) return 'M0';
      if (monthsDiff === 1) return 'M1';
      if (monthsDiff === 2) return 'UPGRADE';
      return 'PERIOD';
    };

    const poolCategory = computePool(registrationDate);

    return {
      student_id: String(findValue(row, ['studentid', 'student_id', 'id', 'sid', 'Student ID']) || '').trim(),
      student_name: findValue(row, ['studentname', 'student_name', 'name', 'Student Name']),
      cm_name: findValue(row, [
        'thelastcurrentnameofthelpemployeeassigned',
        'The last (current) name of the LP employee assigned',
        'cmname', 'cm_name', 'crm', 'crmname', 'agent',
        'thelastcurrentnameofthelpassigned',
        'lpemployee', 'lpname',
        'CM',
      ]),
      team_name: findValue(row, [
        'lastcurrentassignedlpemployeegroupname',
        'The last (current) assigned LP employee group name',
        'teamname', 'team_name', 'team',
        'CM Team', 'cmteam',
      ]),
      class_consumption_this_month: consumption,
      class_consumption_last_month: consumptionLastMonth,
      class_consumption_total: toNumber(findValue(row, [
        'totalnumberofcards', 'Total number of cards',
        'classconsumptiontotal', 'class_consumption_total', 'totalconsumption',
        'Total cards now', 'totalcardsnow',
      ])),
      pool_category: poolCategory,
      registration_date: registrationDate,
      follow_up_status: findValue(row, ['followupstatus', 'follow_up_status', 'status', 'followup']),
      last_contact_date: findValue(row, ['lastcontactdate', 'last_contact_date', 'lastcontact', 'lplastnotetime', 'LP Last note time']),
      student_level: findValue(row, ['studentlevel', 'student_level', 'level', 'currentlevel', 'Student level']),
    };
  }).filter(lead => lead.student_id);
}

function downloadCSVTemplate() {
  const headers = [
    'Student ID', 'Student Name', 'Student level',
    'The last (current) name of the LP employee assigned',
    'The last (current) assigned LP employee group name',
    'Class consumption this month', 'Class consumption last month',
    'Total number of cards', 'LP Last note time', 'Registration Date',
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
  const [showHeaders, setShowHeaders] = useState(false);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [isCCOnlyFile, setIsCCOnlyFile] = useState(false);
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
    setRawHeaders([]);
    setShowHeaders(false);
    setIsCCOnlyFile(false);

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

    // Detect CC-only file format: has CC This Month but no Last Month column
    const normalizedHeaders = parsed.rawHeaders.map(h => normalize(h));
    const hasCCThisMonth = normalizedHeaders.some(h => h.includes('ccthismonth') || (h.includes('thismonth') && h.includes('class')));
    const hasLastMonth = normalizedHeaders.some(h => h.includes('lastmonth'));
    const ccOnly = hasCCThisMonth && !hasLastMonth;
    setIsCCOnlyFile(ccOnly);

    setPreviewData(leads.slice(0, 10));
    setAllParsedData(leads);
    setRawHeaders(parsed.rawHeaders);
    setParseError(null);
    const ccLabel = ccOnly ? ' (CC-only format — last month will be rotated)' : '';
    toast.success(`Parsed ${leads.length} leads from ${parsed.fileType.toUpperCase()} file.${ccLabel} Ready to import.`);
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
      profilesRemoved: 0,
      profilesCreated: 0,
      profilesUpdated: 0,
      errors: [],
    };

    const batchSize = 200;
    const importBatchId = crypto.randomUUID();

    // Phase 0: If CC-only file, rotate existing "this month" → "last month"
    let existingConsumptionMap: Record<string, number> = {};
    if (isCCOnlyFile) {
      setProgressLabel('Rotating last month consumption...');
      try {
        const studentIds = allParsedData.map(l => l.student_id);
        // Fetch existing class_consumption_this_month for all students in batches
        for (let i = 0; i < studentIds.length; i += 500) {
          const batch = studentIds.slice(i, i + 500);
          const { data } = await supabase
            .from('leads_database')
            .select('student_id, class_consumption_this_month')
            .in('student_id', batch);
          if (data) {
            for (const row of data) {
              existingConsumptionMap[row.student_id] = row.class_consumption_this_month ?? 0;
            }
          }
        }
        // Apply rotation: set each lead's last_month to the previously stored this_month
        for (const lead of allParsedData) {
          if (existingConsumptionMap[lead.student_id] !== undefined) {
            lead.class_consumption_last_month = existingConsumptionMap[lead.student_id];
          }
        }
        console.log(`[LeadsImporter] CC rotation: rotated ${Object.keys(existingConsumptionMap).length} existing records`);
      } catch (err: any) {
        console.error('[LeadsImporter] CC rotation error:', err.message);
      }
    }

    // Phase 1: Import leads into leads_database (true batch upserts)
    setProgressLabel('Importing leads...');
    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);

      try {
        const upsertRows = batch.map(lead => ({
          student_id: lead.student_id,
          student_name: lead.student_name,
          cm_name: lead.cm_name,
          team_name: lead.team_name,
          class_consumption_this_month: lead.class_consumption_this_month,
          class_consumption_last_month: lead.class_consumption_last_month,
          class_consumption_total: lead.class_consumption_total,
          pool_category: lead.pool_category,
          registration_date: lead.registration_date || null,
          follow_up_status: lead.follow_up_status,
          last_contact_date: lead.last_contact_date ? new Date(lead.last_contact_date).toISOString().split('T')[0] : null,
          student_level: lead.student_level,
          import_batch_id: importBatchId,
          import_date: new Date().toISOString().split('T')[0],
          updated_at: new Date().toISOString(),
        } as any));

        const { error } = await supabase
          .from('leads_database')
          .upsert(upsertRows, { onConflict: 'student_id' });

        if (error) {
          importResult.failed += batch.length;
          importResult.errors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
        } else {
          importResult.imported += batch.length;
        }
      } catch (err: any) {
        importResult.failed += batch.length;
        importResult.errors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${err.message}`);
      }

      setProgress(Math.round(((i + batch.length) / allParsedData.length) * 50));
    }

    // Phase 1b: Batch-sync customer metrics
    setProgressLabel('Syncing customer profiles...');
    const customerSyncBatch = 200;
    for (let i = 0; i < allParsedData.length; i += customerSyncBatch) {
      const batch = allParsedData.slice(i, i + customerSyncBatch);
      // Use individual updates but don't fail the import on these
      const promises = batch.map(lead =>
        supabase
          .from('customers')
          .update({
            class_consumption_pct: lead.class_consumption_this_month ?? 0,
            class_consumption_last_month: lead.class_consumption_last_month ?? 0,
            pool_category: lead.pool_category ?? null,
            registration_date: lead.registration_date || null,
            student_level: lead.student_level ?? null,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('student_id', lead.student_id)
      );
      await Promise.all(promises);
      setProgress(50 + Math.round(((i + batch.length) / allParsedData.length) * 20));
    }

    // Phase 1.5: Send per-user batch notifications for imported leads
    try {
      const leadsByCm: Record<string, number> = {};
      for (const lead of allParsedData) {
        if (lead.cm_name) {
          const key = lead.cm_name.trim().toLowerCase();
          leadsByCm[key] = (leadsByCm[key] || 0) + 1;
        }
      }

      const uniqueCmNames = Object.keys(leadsByCm);
      if (uniqueCmNames.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, crm_name')
          .not('crm_name', 'is', null);

        if (profiles) {
          const notifRows: { user_id: string; title: string; message: string; type: string; source_type: string }[] = [];
          for (const p of profiles) {
            const normCrm = (p.crm_name || '').trim().toLowerCase();
            if (leadsByCm[normCrm]) {
              notifRows.push({
                user_id: p.user_id,
                title: 'New Leads Imported',
                message: `${leadsByCm[normCrm]} leads assigned to you in today's import`,
                type: 'lead_imported',
                source_type: 'leads_database',
              });
            }
          }
          if (notifRows.length > 0) {
            await supabase.from('notifications').insert(notifRows);
          }
        }
      }
    } catch { /* best effort */ }

    // Phase 2: Cleanup stale leads not in today's file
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

    // Phase 2.5: Remove orphan customer profiles not in the new file
    setProgressLabel('Cleaning up orphan customer profiles...');
    try {
      let allCustomerRecords: { id: string; student_id: string }[] = [];
      let cFrom = 0;
      while (true) {
        const { data: page } = await supabase
          .from('customers')
          .select('id, student_id')
          .not('student_id', 'is', null)
          .range(cFrom, cFrom + 999);
        if (!page || page.length === 0) break;
        allCustomerRecords.push(...page.map((r: any) => ({ id: r.id, student_id: r.student_id })));
        if (page.length < 1000) break;
        cFrom += 1000;
      }

      const orphanIds = allCustomerRecords
        .filter(c => c.student_id && !uploadedStudentIds.has(c.student_id))
        .map(c => c.id);

      for (let i = 0; i < orphanIds.length; i += 100) {
        const batch = orphanIds.slice(i, i + 100);
        const { error } = await supabase.from('customers').delete().in('id', batch);
        if (!error) {
          importResult.profilesRemoved += batch.length;
        } else {
          console.error('Orphan customer cleanup error:', error.message);
        }
      }
    } catch (err: any) {
      console.error('Orphan customer cleanup failed:', err.message);
    }

    setProgress(90);

    // Phase 3: Log to data_flow_logs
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

    if (importResult.failed === 0) {
      toast.success(`Imported ${importResult.imported} leads. Removed ${importResult.removed} stale leads & ${importResult.profilesRemoved} orphan profiles.`);
    } else {
      toast.warning(`Imported ${importResult.imported} leads (${importResult.failed} failed). Removed ${importResult.removed} stale leads & ${importResult.profilesRemoved} orphan profiles.`);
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
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
              <Info className="h-3 w-3 shrink-0" />
              <span>
                File: {diagnostics.fileName} ({diagnostics.fileType.toUpperCase()}) •
                Rows: {diagnostics.rowCount} •
                Columns: {diagnostics.rawHeaders.length}
              </span>
            </div>

            {/* Detected Headers Collapsible */}
            {rawHeaders.length > 0 && (
              <Collapsible open={showHeaders} onOpenChange={setShowHeaders}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="w-full justify-between text-xs h-7">
                    <span>Detected Column Headers ({rawHeaders.length})</span>
                    {showHeaders ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="flex flex-wrap gap-1 p-2 bg-muted/30 rounded-lg">
                    {rawHeaders.map((h, i) => (
                      <Badge
                        key={i}
                        variant={isKnownHeader(h) ? 'default' : 'outline'}
                        className={`text-xs font-mono ${isKnownHeader(h) ? '' : 'opacity-60'}`}
                      >
                        {h}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 px-1">
                    Highlighted headers are matched to known fields. Unmatched headers are dimmed.
                  </p>
                </CollapsibleContent>
              </Collapsible>
            )}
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
                        This Mo: {lead.class_consumption_this_month || 0} • Last Mo: {lead.class_consumption_last_month || 0}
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
              Import All {allParsedData.length} Leads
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
                <p className="text-xs text-muted-foreground">Stale Leads Removed</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent-foreground">{result.profilesRemoved}</p>
                <p className="text-xs text-muted-foreground">Profiles Cleaned</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Only customers from the latest file are visible. Matching profiles preserved automatically.
            </p>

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

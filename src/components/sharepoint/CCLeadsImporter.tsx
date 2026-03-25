import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, RefreshCw, Info, ChevronDown, ChevronUp, ArrowRightLeft } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useFileParser } from '@/hooks/useFileParser';

interface CCLeadRecord {
  student_id: string;
  student_name?: string;
  cm_name?: string;
  team_name?: string;
  class_consumption_this_month: number;
  class_consumption_last_month?: number;
  class_consumption_total?: number;
  registration_date?: string;
  pool_category?: string;
  student_level?: string;
}

interface CCImportResult {
  total: number;
  updated: number;
  failed: number;
  rotated: number;
  customersUpdated: number;
  errors: string[];
}

const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');

const toNumber = (value: unknown): number => {
  if (value === undefined || value === null || value === '') return 0;
  const cleaned = String(value).replace(/,/g, '').trim();
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const findValue = (row: Record<string, any>, keys: string[]) => {
  const rowKeys = Object.keys(row);
  for (const key of keys) {
    const normKey = normalize(key);
    const found = rowKeys.find(k => normalize(k) === normKey);
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  for (const key of keys) {
    const normKey = normalize(key);
    const found = rowKeys.find(k => normalize(k).startsWith(normKey));
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  for (const key of keys) {
    const normKey = normalize(key);
    const found = rowKeys.find(k => normalize(k).includes(normKey));
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  return undefined;
};

const CC_FIELD_PATTERNS = [
  'id', 'studentid', 'ccthismonth', 'cm', 'cmteam', 'totalcardsnow',
  'cardonsystem', 'prebooked', 'classconsumption',
];

const isKnownCCHeader = (header: string) => {
  const n = normalize(header);
  return CC_FIELD_PATTERNS.some(p => n.includes(p));
};

function parseRegistrationDate(row: Record<string, any>): string | undefined {
  const regDateRaw = findValue(row, [
    'registrationdate', 'registration_date', 'reg_date', 'Registration Date',
    'registerdate', 'register_date', 'regdate',
  ]);
  if (!regDateRaw) return undefined;

  let d: Date | null = null;
  const rawStr = String(regDateRaw).trim();

  // Excel serial number
  if (!isNaN(Number(rawStr)) && Number(rawStr) > 1000) {
    const serial = Number(rawStr);
    d = new Date(Math.round((serial - 25569) * 86400 * 1000));
  }
  if (!d || isNaN(d.getTime())) {
    const ymdMatch = rawStr.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);
    if (ymdMatch) d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
  }
  if (!d || isNaN(d.getTime())) {
    const ddmmMatch = rawStr.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
    if (ddmmMatch) d = new Date(Number(ddmmMatch[3]), Number(ddmmMatch[2]) - 1, Number(ddmmMatch[1]));
  }
  if (!d || isNaN(d.getTime())) {
    const mdyyMatch = rawStr.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2})$/);
    if (mdyyMatch) {
      let year = Number(mdyyMatch[3]);
      year = year >= 50 ? 1900 + year : 2000 + year;
      d = new Date(year, Number(mdyyMatch[1]) - 1, Number(mdyyMatch[2]));
    }
  }
  if (!d || isNaN(d.getTime())) d = new Date(regDateRaw);
  if (d && !isNaN(d.getTime()) && d.getFullYear() > 1970) {
    return d.toISOString().split('T')[0];
  }
  return undefined;
}

function computePool(regDate: string | undefined): string {
  if (!regDate) return 'UNKNOWN';
  const now = new Date();
  const reg = new Date(regDate);
  const monthsDiff = (now.getFullYear() * 12 + now.getMonth()) - (reg.getFullYear() * 12 + reg.getMonth());
  if (monthsDiff === 0) return 'M0';
  if (monthsDiff === 1) return 'M1';
  if (monthsDiff === 2) return 'UPGRADE';
  return 'PERIOD';
}

function parseCCData(data: Record<string, any>[]): CCLeadRecord[] {
  if (data.length > 0) {
    console.log('[CCLeadsImporter] Raw headers:', Object.keys(data[0]));
  }

  return data.map(row => {
    const registrationDate = parseRegistrationDate(row);
    const poolCategory = computePool(registrationDate);

    return {
      student_id: String(findValue(row, ['studentid', 'student_id', 'id', 'sid', 'Student ID']) || '').trim(),
      student_name: findValue(row, ['studentname', 'student_name', 'name', 'Student Name']),
      cm_name: findValue(row, [
        'CM', 'cmname', 'cm_name', 'crm', 'crmname',
        'lpemployee', 'lpname',
        'thelastcurrentnameofthelpemployeeassigned',
      ]),
      team_name: findValue(row, [
        'CM Team', 'cmteam', 'teamname', 'team_name', 'team',
        'lastcurrentassignedlpemployeegroupname',
      ]),
      class_consumption_this_month: toNumber(findValue(row, [
        'CC This Month', 'ccthismonth',
        'classconsumptionthismonth', 'class_consumption_this_month',
      ])),
      class_consumption_total: toNumber(findValue(row, [
        'Total cards now', 'totalcardsnow',
        'totalnumberofcards', 'classconsumptiontotal',
      ])),
      registration_date: registrationDate,
      pool_category: poolCategory,
      student_level: findValue(row, ['studentlevel', 'student_level', 'level', 'Student level']),
    };
  }).filter(lead => lead.student_id);
}

export function CCLeadsImporter() {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<CCImportResult | null>(null);
  const [previewData, setPreviewData] = useState<CCLeadRecord[]>([]);
  const [allParsedData, setAllParsedData] = useState<CCLeadRecord[]>([]);
  const [parseError, setParseError] = useState<{ message: string; headers: string[] } | null>(null);
  const [fileName, setFileName] = useState('');
  const [showHeaders, setShowHeaders] = useState(false);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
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

    const parsed = await parseFile(file);

    if (parsed.rowCount === 0) {
      setParseError({
        message: parsed.rawHeaders.length > 0
          ? 'No data rows detected in the file.'
          : 'Could not detect any headers or data.',
        headers: parsed.rawHeaders,
      });
      toast.error('No data rows detected');
      return;
    }

    const leads = parseCCData(parsed.data);

    if (leads.length === 0) {
      setParseError({
        message: `Found ${parsed.rowCount} rows but no valid leads. A "Student ID" or "ID" column is required.`,
        headers: parsed.rawHeaders,
      });
      toast.error('No valid leads found — missing ID column');
      return;
    }

    setPreviewData(leads.slice(0, 10));
    setAllParsedData(leads);
    setRawHeaders(parsed.rawHeaders);
    setParseError(null);
    toast.success(`Parsed ${leads.length} CC leads. Ready to import (update-only mode).`);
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

    const importResult: CCImportResult = {
      total: allParsedData.length,
      updated: 0,
      failed: 0,
      rotated: 0,
      customersUpdated: 0,
      errors: [],
    };

    // Phase 1: Rotate existing "this month" → "last month"
    setProgressLabel('Rotating last month consumption...');
    const existingConsumptionMap: Record<string, number> = {};
    try {
      const studentIds = allParsedData.map(l => l.student_id);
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
      // Apply rotation
      for (const lead of allParsedData) {
        if (existingConsumptionMap[lead.student_id] !== undefined) {
          lead.class_consumption_last_month = existingConsumptionMap[lead.student_id];
          importResult.rotated++;
        }
      }
      console.log(`[CCLeadsImporter] Rotated ${importResult.rotated} existing records`);
    } catch (err: any) {
      console.error('[CCLeadsImporter] Rotation error:', err.message);
    }
    setProgress(20);

    // Phase 2: Upsert into leads_database (update-only fields, NO delete)
    // Deduplicate by student_id — keep the last occurrence so later rows win
    const deduped = Array.from(
      allParsedData.reduce((map, lead) => {
        map.set(lead.student_id, lead);
        return map;
      }, new Map<string, CCLeadRecord>()).values()
    );
    if (deduped.length < allParsedData.length) {
      console.log(`[CCLeadsImporter] Deduplicated ${allParsedData.length} → ${deduped.length} (removed ${allParsedData.length - deduped.length} duplicate student IDs)`);
    }

    setProgressLabel('Updating leads consumption...');
    const batchSize = 200;
    for (let i = 0; i < deduped.length; i += batchSize) {
      const batch = deduped.slice(i, i + batchSize);
      try {
        const upsertRows = batch.map(lead => {
          const row: Record<string, any> = {
            student_id: lead.student_id,
            cm_name: lead.cm_name,
            team_name: lead.team_name,
            class_consumption_this_month: lead.class_consumption_this_month,
            class_consumption_last_month: lead.class_consumption_last_month ?? 0,
            class_consumption_total: lead.class_consumption_total ?? 0,
            import_date: new Date().toISOString().split('T')[0],
            updated_at: new Date().toISOString(),
          };
          if (lead.student_name) row.student_name = lead.student_name;
          if (lead.registration_date) row.registration_date = lead.registration_date;
          if (lead.pool_category && lead.pool_category !== 'UNKNOWN') row.pool_category = lead.pool_category;
          if (lead.student_level) row.student_level = lead.student_level;
          return row;
        });

        const { error } = await supabase
          .from('leads_database')
          .upsert(upsertRows as any, { onConflict: 'student_id' });

        if (error) {
          importResult.failed += batch.length;
          importResult.errors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
        } else {
          importResult.updated += batch.length;
        }
      } catch (err: any) {
        importResult.failed += batch.length;
        importResult.errors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${err.message}`);
      }
      setProgress(20 + Math.round(((i + batch.length) / allParsedData.length) * 40));
    }

    // Phase 3: Sync consumption values to customers table
    setProgressLabel('Syncing customer profiles...');
    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);
      const promises = batch.map(lead => {
        const updateData: Record<string, any> = {
          class_consumption_pct: lead.class_consumption_this_month ?? 0,
          class_consumption_last_month: lead.class_consumption_last_month ?? 0,
          updated_at: new Date().toISOString(),
        };
        if (lead.pool_category && lead.pool_category !== 'UNKNOWN') updateData.pool_category = lead.pool_category;
        if (lead.registration_date) updateData.registration_date = lead.registration_date;
        if (lead.student_level) updateData.student_level = lead.student_level;
        return supabase
          .from('customers')
          .update(updateData as any)
          .eq('student_id', lead.student_id);
      });
      const results = await Promise.all(promises);
      importResult.customersUpdated += results.filter(r => !r.error).length;
      setProgress(60 + Math.round(((i + batch.length) / allParsedData.length) * 30));
    }

    // Phase 4: Log
    const elapsed = Date.now() - startTime;
    try {
      await supabase.from('data_flow_logs').insert({
        flow_name: 'cc_leads_update',
        source_endpoint: fileName,
        destination_table: 'leads_database',
        records_count: importResult.updated,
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
      toast.success(`Updated ${importResult.updated} leads. Rotated ${importResult.rotated} consumption records. ${importResult.customersUpdated} customer profiles synced.`);
    } else {
      toast.warning(`Updated ${importResult.updated} leads (${importResult.failed} failed).`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5" />
          Class Consumption Update
        </CardTitle>
        <CardDescription>
          Update class consumption from the monthly CC report. This is <strong>update-only</strong> — no leads or customers will be deleted.
          Existing "CC This Month" values are rotated to "Last Month" before writing new values.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Info Banner */}
        <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 flex items-start gap-2">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground mb-1">How this differs from the full Leads Import:</p>
            <ul className="list-disc list-inside space-y-0.5">
              <li>Only updates consumption data — does NOT delete any leads or customers</li>
              <li>Automatically rotates current month → last month before writing</li>
              <li>Expected columns: <code className="text-primary">ID</code>, <code className="text-primary">CC This Month</code>, <code className="text-primary">CM</code>, <code className="text-primary">CM Team</code>, <code className="text-primary">Total cards now</code></li>
            </ul>
          </div>
        </div>

        {/* File Upload */}
        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <Input
            id="cc-leads-file"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => document.getElementById('cc-leads-file')?.click()}
            disabled={isImporting || isParsing}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isParsing ? 'Parsing...' : 'Select CC Leads File'}
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Supported: Excel (.xlsx, .xls) or CSV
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
                        variant={isKnownCCHeader(h) ? 'default' : 'outline'}
                        className={`text-xs font-mono ${isKnownCCHeader(h) ? '' : 'opacity-60'}`}
                      >
                        {h}
                      </Badge>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}

        {/* Parse Error */}
        {parseError && (
          <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive text-sm">{parseError.message}</p>
                {parseError.headers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {parseError.headers.slice(0, 15).map((h, i) => (
                      <Badge key={i} variant="outline" className="text-xs font-mono">{h}</Badge>
                    ))}
                  </div>
                )}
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
                      <p className="font-medium text-sm">ID: {lead.student_id}</p>
                      <p className="text-xs text-muted-foreground">
                        CM: {lead.cm_name || 'N/A'} • Team: {lead.team_name || '—'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-primary">
                        CC: {lead.class_consumption_this_month}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Total: {lead.class_consumption_total || 0}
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
              Update {allParsedData.length} Leads (No Deletions)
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
                <p className="text-2xl font-bold text-primary">{result.updated}</p>
                <p className="text-xs text-muted-foreground">Leads Updated</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-accent-foreground">{result.rotated}</p>
                <p className="text-xs text-muted-foreground">CC Rotated</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.customersUpdated}</p>
                <p className="text-xs text-muted-foreground">Profiles Synced</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-destructive">{result.failed}</p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="bg-destructive/10 rounded-lg p-3">
                <p className="text-sm font-medium text-destructive mb-2">Errors:</p>
                <ScrollArea className="h-[100px]">
                  {result.errors.slice(0, 10).map((err, idx) => (
                    <p key={idx} className="text-xs text-muted-foreground">{err}</p>
                  ))}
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

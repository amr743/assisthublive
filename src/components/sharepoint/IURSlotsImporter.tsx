import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, RefreshCw, Info, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

interface ParsedSlotRow {
  useraccount: string;
  unitName: string;
  unitNumber: number;
  slotDate: string;
  slotTime: string;
  matchedUserId: string | null;
  matchStatus: 'matched' | 'unmatched' | 'pending';
}

interface ImportResult {
  total: number;
  inserted: number;
  skipped: number;
  failed: number;
  errors: string[];
}

const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');

/**
 * Parse the start_time column value (format: "YYYYMMDD HH:MM:SS" or similar)
 * Returns { date: "YYYY-MM-DD", time: "HH:MM" }
 */
function parseStartTime(raw: any): { date: string; time: string } | null {
  if (!raw) return null;
  const str = String(raw).trim();

  // Try "YYYYMMDD HH:MM:SS" format
  const match1 = str.match(/^(\d{4})(\d{2})(\d{2})\s+(\d{1,2}):(\d{2})/);
  if (match1) {
    return {
      date: `${match1[1]}-${match1[2]}-${match1[3]}`,
      time: `${match1[4].padStart(2, '0')}:${match1[5]}`,
    };
  }

  // Try "YYYY-MM-DD HH:MM:SS" or "YYYY/MM/DD HH:MM:SS"
  const match2 = str.match(/^(\d{4})[\-\/](\d{1,2})[\-\/](\d{1,2})\s+(\d{1,2}):(\d{2})/);
  if (match2) {
    return {
      date: `${match2[1]}-${match2[2].padStart(2, '0')}-${match2[3].padStart(2, '0')}`,
      time: `${match2[4].padStart(2, '0')}:${match2[5]}`,
    };
  }

  // Try Excel serial number (days since 1900-01-01)
  const num = Number(str);
  if (!isNaN(num) && num > 40000 && num < 60000) {
    const excelEpoch = new Date(1899, 11, 30);
    const dateObj = new Date(excelEpoch.getTime() + num * 86400000);
    const hours = dateObj.getUTCHours();
    const minutes = dateObj.getUTCMinutes();
    return {
      date: dateObj.toISOString().slice(0, 10),
      time: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    };
  }

  return null;
}

/**
 * Extract unit number from the "name" column (e.g., "Level 1 Unit 12" → 12)
 */
function extractUnitNumber(name: string): number {
  const match = name.match(/unit\s*(\d+)/i);
  return match ? parseInt(match[1], 10) : 0;
}

/**
 * Find column value by trying multiple header variations
 */
function findColumn(row: Record<string, any>, candidates: string[]): any {
  for (const key of candidates) {
    const normKey = normalize(key);
    const found = Object.keys(row).find(k => normalize(k) === normKey);
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  return undefined;
}

export function IURSlotsImporter() {
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedSlotRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [diagnostics, setDiagnostics] = useState<{ rawHeaders: string[]; totalRows: number; matchedCount: number; unmatchedCount: number } | null>(null);

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setResult(null);
    setProgress(0);
    setParsedRows([]);
    setFileName(file.name);
    setIsParsing(true);
    setDiagnostics(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: false });

      // Use first sheet
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error('No sheets found in workbook');

      const rawData: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
      if (rawData.length === 0) throw new Error('No data rows found');

      const rawHeaders = Object.keys(rawData[0]);

      // Parse rows, carrying forward merged-cell values
      let lastUserAccount = '';
      let lastUnitName = '';
      const rows: Array<{ useraccount: string; unitName: string; startTime: any }> = [];

      for (const row of rawData) {
        const ua = findColumn(row, ['useraccount', 'user_account', 'UserAccount', 'user account']);
        const name = findColumn(row, ['name', 'Name', 'unitname', 'unit_name', 'Unit Name']);
        const st = findColumn(row, [
          'start_time(ymdhms)', 'start_time', 'starttime', 'Start Time', 'start time',
          'starttimeymdhms', 'start_time_ymdhms',
        ]);

        if (ua) lastUserAccount = String(ua).trim();
        if (name) lastUnitName = String(name).trim();

        if (!lastUserAccount || !st) continue;

        rows.push({ useraccount: lastUserAccount, unitName: lastUnitName, startTime: st });
      }

      // Parse dates and extract unit numbers
      const parsedSlots: ParsedSlotRow[] = [];
      for (const r of rows) {
        const parsed = parseStartTime(r.startTime);
        if (!parsed) continue;

        const unitNumber = extractUnitNumber(r.unitName);
        parsedSlots.push({
          useraccount: r.useraccount,
          unitName: r.unitName,
          unitNumber: unitNumber || 1,
          slotDate: parsed.date,
          slotTime: parsed.time,
          matchedUserId: null,
          matchStatus: 'pending',
        });
      }

      if (parsedSlots.length === 0) {
        throw new Error('No valid slot rows found. Check columns: useraccount, name, start_time(ymdhms)');
      }

      // Match CRM names to user IDs
      const uniqueCrmNames = [...new Set(parsedSlots.map(s => s.useraccount))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, crm_name')
        .in('crm_name', uniqueCrmNames);

      const crmMap = new Map<string, string>();
      if (profiles) {
        for (const p of profiles) {
          if (p.crm_name) crmMap.set(p.crm_name.toLowerCase().trim(), p.user_id);
        }
      }

      // Also try case-insensitive match
      for (const slot of parsedSlots) {
        const userId = crmMap.get(slot.useraccount.toLowerCase().trim());
        if (userId) {
          slot.matchedUserId = userId;
          slot.matchStatus = 'matched';
        } else {
          slot.matchStatus = 'unmatched';
        }
      }

      const matchedCount = parsedSlots.filter(s => s.matchStatus === 'matched').length;
      const unmatchedCount = parsedSlots.filter(s => s.matchStatus === 'unmatched').length;

      setDiagnostics({ rawHeaders, totalRows: parsedSlots.length, matchedCount, unmatchedCount });
      setParsedRows(parsedSlots);
      toast.success(`Parsed ${parsedSlots.length} slots (${matchedCount} matched, ${unmatchedCount} unmatched)`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to parse file');
    } finally {
      setIsParsing(false);
    }
  }, []);

  const handleImport = async () => {
    const matchedRows = parsedRows.filter(r => r.matchedUserId);
    if (matchedRows.length === 0) {
      toast.error('No matched users to import');
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setResult(null);

    const importResult: ImportResult = { total: matchedRows.length, inserted: 0, skipped: 0, failed: 0, errors: [] };
    const batchSize = 100;

    for (let i = 0; i < matchedRows.length; i += batchSize) {
      const batch = matchedRows.slice(i, i + batchSize);
      setProgressLabel(`Inserting slots ${i + 1}-${Math.min(i + batchSize, matchedRows.length)}...`);

      const inserts = batch.map(r => ({
        user_id: r.matchedUserId!,
        slot_date: r.slotDate,
        slot_time: r.slotTime,
        unit_number: r.unitNumber,
      }));

      const { error } = await supabase.from('iur_slots').insert(inserts);

      if (error) {
        importResult.failed += batch.length;
        importResult.errors.push(error.message);
      } else {
        importResult.inserted += batch.length;
      }

      setProgress(Math.round(((i + batch.length) / matchedRows.length) * 100));
    }

    // Log
    try {
      await supabase.from('data_flow_logs').insert({
        flow_name: 'iur_slots_import',
        source_endpoint: fileName,
        destination_table: 'iur_slots',
        records_count: importResult.inserted,
        status: importResult.failed > 0 ? 'partial' : 'completed',
        error_message: importResult.errors.length > 0 ? importResult.errors.slice(0, 5).join('; ') : null,
      });
    } catch { /* best effort */ }

    setResult(importResult);
    setIsImporting(false);
    setProgressLabel('');

    if (importResult.failed === 0) {
      toast.success(`Created ${importResult.inserted} IUR slots for ${new Set(matchedRows.map(r => r.useraccount)).size} users`);
    } else {
      toast.warning(`Created ${importResult.inserted} slots, ${importResult.failed} failed`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          IUR Slots Import
        </CardTitle>
        <CardDescription>
          Upload the IUR slots Excel to bulk-create time slots. Required columns: <code className="text-xs bg-muted px-1 rounded">useraccount</code>, <code className="text-xs bg-muted px-1 rounded">name</code>, <code className="text-xs bg-muted px-1 rounded">start_time(ymdhms)</code>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* File Upload */}
        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <Input
            id="iur-slots-file"
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => document.getElementById('iur-slots-file')?.click()}
            disabled={isImporting || isParsing}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isParsing ? 'Parsing...' : 'Select IUR Slots File'}
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            "useraccount" → CRM Name • "name" → Unit • "start_time" → Date & Time
          </p>
        </div>

        {/* Diagnostics */}
        {diagnostics && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
            <Info className="h-3 w-3 shrink-0" />
            <span>
              {diagnostics.totalRows} slots parsed •{' '}
              <span className="text-green-600 dark:text-green-400">{diagnostics.matchedCount} matched</span> •{' '}
              <span className="text-amber-600 dark:text-amber-400">{diagnostics.unmatchedCount} unmatched</span> •
              Headers: {diagnostics.rawHeaders.slice(0, 5).join(', ')}
            </span>
          </div>
        )}

        {/* Preview */}
        {parsedRows.length > 0 && !isImporting && !result && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              Preview (first {Math.min(15, parsedRows.length)} of {parsedRows.length} slots)
            </h4>
            <ScrollArea className="h-[280px] border rounded-lg">
              <div className="p-2 space-y-1">
                {parsedRows.slice(0, 15).map((row, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{row.useraccount}</p>
                      <p className="text-xs text-muted-foreground truncate">{row.unitName}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      <Badge variant="outline" className="text-xs">U{row.unitNumber}</Badge>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">{row.slotDate} {row.slotTime}</span>
                      {row.matchStatus === 'matched' ? (
                        <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            {diagnostics && diagnostics.unmatchedCount > 0 && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                ⚠ {diagnostics.unmatchedCount} slots will be skipped (CRM name not found in profiles)
              </p>
            )}

            <Button onClick={handleImport} disabled={isImporting} className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Import {parsedRows.filter(r => r.matchedUserId).length} Matched Slots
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
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.inserted}</p>
                <p className="text-xs text-muted-foreground">Slots Created</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-amber-600">{result.skipped}</p>
                <p className="text-xs text-muted-foreground">Skipped</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-destructive">{result.failed}</p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="bg-destructive/10 rounded-lg p-3">
                <p className="text-sm font-medium text-destructive mb-2">Errors:</p>
                <ScrollArea className="h-[80px]">
                  {result.errors.map((err, idx) => (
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
                setParsedRows([]);
                setDiagnostics(null);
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

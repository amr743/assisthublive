import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, RefreshCw, Info, Gift } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

interface ReferralRecord {
  referral_student_id: string;
  referral_student_name: string;
  referrer_student_id: string;
  cc_name: string;
  lp_name: string;
  first_ft_attend_time: string;
  first_normal_pay_time: string;
}

interface ImportResult {
  total: number;
  inserted: number;
  duplicates: number;
  notFound: number;
  failed: number;
  followUpCreated: number;
  errors: string[];
}

const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');
const stripIdCommas = (id: string) => id.replace(/,/g, '').trim();

const findValue = (row: Record<string, any>, keys: string[]) => {
  for (const key of keys) {
    const normKey = normalize(key);
    const found = Object.keys(row).find(k => normalize(k) === normKey);
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  return undefined;
};

function parseReferralData(data: Record<string, any>[]): ReferralRecord[] {
  const raw = data.map(row => ({
    referral_student_id: stripIdCommas(String(findValue(row, [
      'studentid', 'student_id', 'Student ID', 'sid', 'referralstudentid', 'referral_student_id',
      'referred_student_id', 'referredstudentid', 'userid', 'user_id', 'User ID',
    ]) || '')),
    referral_student_name: String(findValue(row, [
      'studentname', 'student_name', 'Student Name', 'name', 'referralname',
      'referred_name', 'referredname', 'username', 'user_name', 'User Name',
    ]) || '').trim(),
    referrer_student_id: stripIdCommas(String(findValue(row, [
      'referralstudentid', 'referral_student_id', 'Referral Student ID',
      'referrer_id', 'referrerid', 'referrer', 'parent_id', 'parentid',
      'referring_student_id', 'referringstudentid', 'cm_student_id',
      'customer_student_id', 'source_student_id',
    ]) || '')),
    cc_name: String(findValue(row, [
      'currentccname', 'current_cc_name', 'Current CC Name',
      'cc_name', 'ccname', 'cm_name', 'cmname',
    ]) || '').trim(),
    lp_name: String(findValue(row, [
      'lpname', 'lp_name', 'LP Name', 'lp name',
    ]) || '').trim(),
    first_ft_attend_time: String(findValue(row, [
      'firstftattendtime', 'first_ft_attend_time', 'First FT Attend Time',
    ]) || '').trim(),
    first_normal_pay_time: String(findValue(row, [
      'firstnormalpaytime', 'first_normal_pay_time', 'First Normal Pay Time',
    ]) || '').trim(),
  }));

  // Forward-fill lp_name for merged cells
  let lastLp = '';
  for (const rec of raw) {
    if (rec.lp_name) lastLp = rec.lp_name;
    else rec.lp_name = lastLp;
  }

  return raw.filter(r => r.referral_student_id && r.referrer_student_id);
}

export function ReferralImporter() {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewData, setPreviewData] = useState<ReferralRecord[]>([]);
  const [allParsedData, setAllParsedData] = useState<ReferralRecord[]>([]);
  const [parseError, setParseError] = useState<{ message: string; headers: string[] } | null>(null);
  const [fileName, setFileName] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [diagnostics, setDiagnostics] = useState<{ fileName: string; sheetName: string; rowCount: number; rawHeaders: string[] } | null>(null);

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
    setIsParsing(true);
    setDiagnostics(null);

    try {
      const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');
      let allRows: Record<string, any>[] = [];
      let rawHeaders: string[] = [];
      let usedSheetName = '';

      if (isExcel) {
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });

        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          if (!sheet) continue;
          const sheetData: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
          if (sheetData.length === 0) continue;
          const headers = Object.keys(sheetData[0]);
          const records = parseReferralData(sheetData);
          if (records.length > 0) {
            allRows = sheetData;
            rawHeaders = headers;
            usedSheetName = sheetName;
            break;
          }
        }
      } else {
        const text = await file.text();
        const parsed = await new Promise<{ data: Record<string, any>[]; headers: string[] }>((resolve, reject) => {
          import('papaparse').then(Papa => {
            Papa.default.parse(text, {
              header: true,
              skipEmptyLines: 'greedy',
              transformHeader: (h: string) => h.replace(/^\uFEFF/, '').trim(),
              complete: (results) => resolve({ data: results.data as Record<string, any>[], headers: results.meta.fields || [] }),
              error: (err: any) => reject(err),
            });
          });
        });
        allRows = parsed.data;
        rawHeaders = parsed.headers;
        usedSheetName = 'CSV';
      }

      if (allRows.length === 0) {
        setParseError({ message: 'No data rows found. Ensure the file has "Student ID" and "Referral Student ID" columns.', headers: rawHeaders });
        toast.error('No referral data found');
        setIsParsing(false);
        return;
      }

      const records = parseReferralData(allRows);
      if (records.length === 0) {
        setParseError({ message: `Found ${allRows.length} rows but could not detect referral columns. Need "Student ID" (the referred) and "Referral Student ID" (the referrer/customer).`, headers: rawHeaders });
        toast.error('No valid referral records found');
        setIsParsing(false);
        return;
      }

      setDiagnostics({ fileName: file.name, sheetName: usedSheetName, rowCount: records.length, rawHeaders });
      setPreviewData(records.slice(0, 10));
      setAllParsedData(records);
      setParseError(null);
      toast.success(`Parsed ${records.length} referral records. Ready to import.`);
    } catch (err: any) {
      setParseError({ message: `Failed to parse file: ${err.message}`, headers: [] });
      toast.error('Failed to parse file');
    } finally {
      setIsParsing(false);
    }
  }, []);

  const handleImport = async () => {
    if (allParsedData.length === 0) return;

    setIsImporting(true);
    setProgress(0);
    setResult(null);

    const importResult: ImportResult = { total: allParsedData.length, inserted: 0, duplicates: 0, notFound: 0, failed: 0, followUpCreated: 0, errors: [] };

    // Group referrals by referrer_student_id
    const byReferrer = new Map<string, ReferralRecord[]>();
    for (const rec of allParsedData) {
      const list = byReferrer.get(rec.referrer_student_id) || [];
      list.push(rec);
      byReferrer.set(rec.referrer_student_id, list);
    }

    // Batch lookup referrer student_ids → customer_ids
    const referrerIds = Array.from(byReferrer.keys());
    const customerMap = new Map<string, string>(); // student_id → customer uuid

    setProgressLabel('Looking up customer profiles...');
    const lookupBatch = 100;
    for (let i = 0; i < referrerIds.length; i += lookupBatch) {
      const batch = referrerIds.slice(i, i + lookupBatch);
      const { data, error } = await supabase
        .from('customers')
        .select('id, student_id')
        .in('student_id', batch);

      if (!error && data) {
        for (const c of data) {
          customerMap.set(c.student_id, c.id);
        }
      }
      setProgress(Math.round(((i + batch.length) / referrerIds.length) * 20));
    }

    // Insert referrals into customer_referrals
    let processed = 0;
    const insertBatch = 50;
    const allInserts: { customer_id: string; referral_student_id: string; referral_student_name: string | null; import_batch: string }[] = [];
    const notFoundRecords: ReferralRecord[] = [];

    for (const [referrerId, records] of byReferrer.entries()) {
      const customerId = customerMap.get(referrerId);
      if (!customerId) {
        importResult.notFound += records.length;
        notFoundRecords.push(...records);
        continue;
      }
      for (const rec of records) {
        allInserts.push({
          customer_id: customerId,
          referral_student_id: rec.referral_student_id,
          referral_student_name: rec.referral_student_name || null,
          import_batch: fileName,
        });
      }
    }

    setProgressLabel('Importing referrals...');
    for (let i = 0; i < allInserts.length; i += insertBatch) {
      const batch = allInserts.slice(i, i + insertBatch);
      setProgressLabel(`Importing referrals... (${i + 1}-${Math.min(i + insertBatch, allInserts.length)})`);

      const { data, error } = await supabase
        .from('customer_referrals' as any)
        .upsert(batch as any, { onConflict: 'customer_id,referral_student_id', ignoreDuplicates: true })
        .select();

      if (error) {
        importResult.failed += batch.length;
        importResult.errors.push(error.message);
      } else {
        const insertedCount = (data as any[])?.length || 0;
        importResult.inserted += insertedCount;
        importResult.duplicates += batch.length - insertedCount;
      }

      setProgress(20 + Math.round(((i + batch.length) / Math.max(allInserts.length, 1)) * 40));
    }

    const isValidDate = (s: string) => s && s !== '-' && s !== '' && /\d{4}/.test(s);

    // Phase 2: Insert not-found records into referral_followup_bank
    if (notFoundRecords.length > 0) {
      setProgressLabel('Creating follow-up bank entries for not-found referrers...');

      // Collect unique CC names and lookup their user_ids
      // Use LP Name (the agent responsible) instead of CC Name
      const uniqueLpNames = [...new Set(notFoundRecords.map(r => r.lp_name).filter(Boolean))];
      const lpNameToUserId = new Map<string, string>();

      for (let i = 0; i < uniqueLpNames.length; i += 50) {
        const batch = uniqueLpNames.slice(i, i + 50);
        const { data } = await supabase
          .from('profiles')
          .select('user_id, crm_name')
          .in('crm_name', batch);

        if (data) {
          for (const p of data) {
            if (p.crm_name) lpNameToUserId.set(p.crm_name, p.user_id);
          }
        }
      }

      // Also try case-insensitive matching for unmatched
      const unmatchedNames = uniqueLpNames.filter(n => !lpNameToUserId.has(n));
      for (const name of unmatchedNames) {
        const { data } = await supabase
          .from('profiles')
          .select('user_id, crm_name')
          .ilike('crm_name', name)
          .limit(1);
        if (data?.[0]?.crm_name) {
          lpNameToUserId.set(name, data[0].user_id);
        }
      }

      setProgress(65);

      // Build follow-up bank inserts
    const deriveStatus = (rec: ReferralRecord): string | null => {
      if (isValidDate(rec.first_normal_pay_time)) return 'paid';
      if (isValidDate(rec.first_ft_attend_time)) return 'showed_up';
      return null;
    };

    const followUpInserts: { customer_phone: string; customer_name: string | null; student_id: string | null; submitted_by: string; submitted_by_crm_name: string | null; referral_status: string | null }[] = [];

      for (const rec of notFoundRecords) {
        const userId = rec.lp_name ? lpNameToUserId.get(rec.lp_name) : null;
        if (!userId) continue;

        followUpInserts.push({
          customer_phone: rec.referral_student_id,
          customer_name: rec.referral_student_name || null,
          student_id: rec.referral_student_id,
          submitted_by: userId,
          submitted_by_crm_name: rec.lp_name || null,
          referral_status: deriveStatus(rec),
        });
      }

      // Deduplicate by student_id + submitted_by
      const seen = new Set<string>();
      const dedupedInserts = followUpInserts.filter(ins => {
        const key = `${ins.student_id}|${ins.submitted_by}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      // Insert in batches with ignoreDuplicates
      for (let i = 0; i < dedupedInserts.length; i += 50) {
        const batch = dedupedInserts.slice(i, i + 50);
        const { data, error } = await supabase
          .from('referral_followup_bank')
          .upsert(batch as any, { onConflict: 'student_id,submitted_by', ignoreDuplicates: true })
          .select();

        if (error) {
          // Try individual inserts if upsert fails (no unique constraint)
          for (const item of batch) {
            // Check if already exists
            const { data: existing } = await supabase
              .from('referral_followup_bank')
              .select('id')
              .eq('student_id', item.student_id || '')
              .eq('submitted_by', item.submitted_by)
              .limit(1);

            if (existing && existing.length > 0) continue; // skip duplicate

            const { error: insertErr } = await supabase
              .from('referral_followup_bank')
              .insert(item);

            if (!insertErr) importResult.followUpCreated++;
          }
        } else {
          importResult.followUpCreated += (data as any[])?.length || 0;
        }

        setProgress(70 + Math.round(((i + batch.length) / dedupedInserts.length) * 25));
      }
    }

    // Also update existing follow-up bank entries with status from ALL parsed records
    const statusUpdates = allParsedData.filter(rec => {
      const status = isValidDate(rec.first_normal_pay_time) ? 'paid' : isValidDate(rec.first_ft_attend_time) ? 'showed_up' : null;
      return status && rec.referral_student_id;
    });
    for (let i = 0; i < statusUpdates.length; i += 50) {
      const batch = statusUpdates.slice(i, i + 50);
      for (const rec of batch) {
        const status = isValidDate(rec.first_normal_pay_time) ? 'paid' : 'showed_up';
        await supabase.from('referral_followup_bank')
          .update({ referral_status: status } as any)
          .eq('student_id', rec.referral_student_id);
      }
    }

    // Log
    try {
      await supabase.from('data_flow_logs').insert({
        flow_name: 'referral_report_import',
        source_endpoint: fileName,
        destination_table: 'customer_referrals',
        records_count: importResult.inserted,
        status: importResult.failed > 0 ? 'partial' : 'completed',
        error_message: importResult.errors.length > 0 ? importResult.errors.slice(0, 5).join('; ') : null,
      });
    } catch { /* best effort */ }

    setResult(importResult);
    setIsImporting(false);
    setProgressLabel('');
    setProgress(100);

    if (importResult.failed === 0) {
      toast.success(`Imported ${importResult.inserted} referrals. ${importResult.duplicates} duplicates skipped. ${importResult.notFound} not found → ${importResult.followUpCreated} follow-up entries created.`);
    } else {
      toast.warning(`Imported ${importResult.inserted} referrals (${importResult.failed} failed). ${importResult.followUpCreated} follow-up entries created.`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gift className="h-5 w-5" />
          Referral Report Import
        </CardTitle>
        <CardDescription>
          Upload the daily referral report to link referred students to their referring customer profiles (Referral Bank).
          Referrer IDs not found in the system will be auto-added to the Referral Follow-Up Bank.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <Input id="referral-file" type="file" accept=".csv,.xlsx,.xls" onChange={handleFileUpload} className="hidden" />
          <Button variant="outline" onClick={() => document.getElementById('referral-file')?.click()} disabled={isImporting || isParsing}>
            <Upload className="mr-2 h-4 w-4" />
            {isParsing ? 'Parsing...' : 'Select Referral Report'}
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Required columns: Student ID (referred), Referral Student ID (the referrer/customer), Current CC Name (agent).
          </p>
        </div>

        {diagnostics && !parseError && allParsedData.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
            <Info className="h-3 w-3 shrink-0" />
            <span>File: {diagnostics.fileName} (Sheet: {diagnostics.sheetName}) • Records: {diagnostics.rowCount} • Columns: {diagnostics.rawHeaders.length}</span>
          </div>
        )}

        {parseError && (
          <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive text-sm">{parseError.message}</p>
                {parseError.headers.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground mb-1">Headers found:</p>
                    <div className="flex flex-wrap gap-1">
                      {parseError.headers.slice(0, 20).map((h, i) => (
                        <Badge key={i} variant="outline" className="text-xs font-mono">{h}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {previewData.length > 0 && !isImporting && !result && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Preview (first {Math.min(10, allParsedData.length)} of {allParsedData.length} records)</h4>
            <ScrollArea className="h-[200px] border rounded-lg">
              <div className="p-2 space-y-2">
                {previewData.map((rec, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                    <div>
                      <p className="font-medium text-sm">{rec.referral_student_name || rec.referral_student_id}</p>
                      <p className="text-xs text-muted-foreground">Referred ID: {rec.referral_student_id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {rec.lp_name && <Badge variant="default" className="text-xs">LP: {rec.lp_name}</Badge>}
                      {rec.cc_name && <Badge variant="secondary" className="text-xs">CC: {rec.cc_name}</Badge>}
                      <Badge variant="outline">Referrer: {rec.referrer_student_id}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Button onClick={handleImport} disabled={isImporting} className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Import {allParsedData.length} Referral Records
            </Button>
          </div>
        )}

        {isImporting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">{progressLabel} {progress}%</p>
          </div>
        )}

        {result && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.inserted}</p>
                <p className="text-xs text-muted-foreground">Imported</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-muted-foreground">{result.duplicates}</p>
                <p className="text-xs text-muted-foreground">Duplicates</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-amber-600">{result.notFound}</p>
                <p className="text-xs text-muted-foreground">Not Found</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-chart-2">{result.followUpCreated}</p>
                <p className="text-xs text-muted-foreground">Follow-Up Created</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-destructive">{result.failed}</p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
            </div>
            {result.followUpCreated > 0 && (
              <div className="bg-chart-2/10 border border-chart-2/30 rounded-lg p-3 text-sm">
                <CheckCircle className="h-4 w-4 inline mr-2 text-chart-2" />
                {result.followUpCreated} not-found referrer records were added to the <strong>Referral Follow-Up Bank</strong> for agents to follow up.
              </div>
            )}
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
            <Button variant="outline" className="w-full" onClick={() => { setResult(null); setPreviewData([]); setAllParsedData([]); setParseError(null); }}>
              Upload Another File
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

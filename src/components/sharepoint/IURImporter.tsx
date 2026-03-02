import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, RefreshCw, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useFileParser } from '@/hooks/useFileParser';

interface IURRecord {
  student_id: string;
  iur_unit: string;
  cm_name?: string;
}

interface IURImportResult {
  total: number;
  updated: number;
  notFound: number;
  failed: number;
  errors: string[];
}

const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');

const findValue = (row: Record<string, any>, keys: string[]) => {
  for (const key of keys) {
    const normKey = normalize(key);
    const found = Object.keys(row).find(k => normalize(k) === normKey);
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
  }
  return undefined;
};

function parseIURData(data: Record<string, any>[]): IURRecord[] {
  return data.map(row => ({
    student_id: String(findValue(row, [
      'studentid', 'student_id', 'id', 'sid', 'Student ID',
    ]) || '').trim(),
    iur_unit: String(findValue(row, [
      'iurunit', 'iur_unit', 'unit', 'IUR Unit', 'IUR',
      'interimunit', 'interim_unit', 'unitname', 'unit_name',
    ]) || '').trim(),
    cm_name: findValue(row, [
      'thelastcurrentnameofthelpemployeeassigned',
      'The last (current) name of the LP employee assigned',
      'cmname', 'cm_name', 'crm', 'crmname', 'agent',
      'lpemployee', 'lpname', 'CM Name', 'CM',
    ]),
  })).filter(r => r.student_id && r.iur_unit);
}

export function IURImporter() {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<IURImportResult | null>(null);
  const [previewData, setPreviewData] = useState<IURRecord[]>([]);
  const [allParsedData, setAllParsedData] = useState<IURRecord[]>([]);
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
          ? 'No data rows detected in the file.'
          : 'Could not detect any headers or data.',
        headers: parsed.rawHeaders,
      });
      toast.error('No data rows detected');
      return;
    }

    const records = parseIURData(parsed.data);

    if (records.length === 0) {
      setParseError({
        message: `Found ${parsed.rowCount} rows but no valid IUR records. Columns "Student ID" and "IUR Unit" are required.`,
        headers: parsed.rawHeaders,
      });
      toast.error('No valid IUR records found');
      return;
    }

    setPreviewData(records.slice(0, 10));
    setAllParsedData(records);
    setParseError(null);
    toast.success(`Parsed ${records.length} IUR records. Ready to import.`);
  }, [parseFile]);

  const handleImport = async () => {
    if (allParsedData.length === 0) {
      toast.error('No data to import');
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setResult(null);

    const importResult: IURImportResult = {
      total: allParsedData.length,
      updated: 0,
      notFound: 0,
      failed: 0,
      errors: [],
    };

    const batchSize = 50;

    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);
      setProgressLabel(`Updating customer profiles... (${i + 1}-${Math.min(i + batchSize, allParsedData.length)})`);

      for (const record of batch) {
        try {
          // Find customer(s) by student_id and update iur_unit
          const { data: existing, error: fetchErr } = await supabase
            .from('customers')
            .select('id')
            .eq('student_id', record.student_id);

          if (fetchErr) throw fetchErr;

          if (!existing || existing.length === 0) {
            importResult.notFound++;
            continue;
          }

          for (const cust of existing) {
            const { error: updateErr } = await supabase
              .from('customers')
              .update({ iur_unit: record.iur_unit } as any)
              .eq('id', cust.id);

            if (updateErr) {
              importResult.failed++;
              importResult.errors.push(`${record.student_id}: ${updateErr.message}`);
            } else {
              importResult.updated++;
            }
          }
        } catch (err: any) {
          importResult.failed++;
          importResult.errors.push(`${record.student_id}: ${err.message}`);
        }
      }

      setProgress(Math.round(((i + batch.length) / allParsedData.length) * 100));
    }

    // Log to data_flow_logs
    try {
      await supabase.from('data_flow_logs').insert({
        flow_name: 'iur_import',
        source_endpoint: fileName,
        destination_table: 'customers',
        records_count: importResult.updated,
        status: importResult.failed > 0 ? 'partial' : 'completed',
        error_message: importResult.errors.length > 0 ? importResult.errors.slice(0, 5).join('; ') : null,
      });
    } catch { /* best effort */ }

    setResult(importResult);
    setIsImporting(false);
    setProgressLabel('');

    if (importResult.failed === 0) {
      toast.success(`Updated ${importResult.updated} customer profiles with IUR data. ${importResult.notFound} student IDs not found.`);
    } else {
      toast.warning(`Updated ${importResult.updated} profiles (${importResult.failed} failed, ${importResult.notFound} not found).`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5" />
          IUR Report Import
        </CardTitle>
        <CardDescription>
          Upload the IUR report to update customer profiles with their IUR unit assignment.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* File Upload */}
        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <Input
            id="iur-file"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => document.getElementById('iur-file')?.click()}
            disabled={isImporting || isParsing}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isParsing ? 'Parsing...' : 'Select IUR File'}
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Required columns: Student ID, IUR Unit. Optional: CM Name.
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

        {/* Parse Error */}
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

        {/* Preview */}
        {previewData.length > 0 && !isImporting && !result && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              Preview (first {Math.min(10, allParsedData.length)} of {allParsedData.length} records)
            </h4>
            <ScrollArea className="h-[200px] border rounded-lg">
              <div className="p-2 space-y-2">
                {previewData.map((rec, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                    <div>
                      <p className="font-medium text-sm">{rec.student_id}</p>
                      <p className="text-xs text-muted-foreground">CM: {rec.cm_name || 'N/A'}</p>
                    </div>
                    <Badge variant="outline">{rec.iur_unit}</Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Button onClick={handleImport} disabled={isImporting} className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Update {allParsedData.length} Customer Profiles with IUR Data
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.updated}</p>
                <p className="text-xs text-muted-foreground">Profiles Updated</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-amber-600">{result.notFound}</p>
                <p className="text-xs text-muted-foreground">Not Found</p>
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

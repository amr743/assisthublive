import { useState, useCallback, useRef } from 'react';
import { ClipboardPaste, FileSpreadsheet, CheckCircle, AlertCircle, Users, RefreshCw, Download, Info, Plus, Trash2, Table2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface LeadRecord {
  student_id: string;
  student_name?: string;
  cm_name?: string;
  team_name?: string;
  class_consumption_this_month?: number;
  class_consumption_total?: number;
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
  errors: string[];
}

// Column definitions for the worksheet
const WORKSHEET_COLUMNS = [
  { key: 'student_id', label: 'Student ID', required: true },
  { key: 'student_name', label: 'Student Name', required: false },
  { key: 'student_level', label: 'Student Level', required: false },
  { key: 'cm_name', label: 'LP Employee Name', required: false },
  { key: 'team_name', label: 'LP Group Name', required: false },
  { key: 'class_consumption_this_month', label: 'Class Consumption (Month)', required: false },
  { key: 'class_consumption_total', label: 'Total Cards', required: false },
  { key: 'follow_up_status', label: 'Follow Up Status', required: false },
  { key: 'last_contact_date', label: 'Last Contact Date', required: false },
  { key: 'fixed_status', label: 'Fixed/Unfixed', required: false },
] as const;

type ColumnKey = typeof WORKSHEET_COLUMNS[number]['key'];

type WorksheetRow = Record<ColumnKey, string>;

function createEmptyRow(): WorksheetRow {
  const row: any = {};
  for (const col of WORKSHEET_COLUMNS) {
    row[col.key] = '';
  }
  return row as WorksheetRow;
}

function parseWorksheetToLeads(rows: WorksheetRow[]): LeadRecord[] {
  return rows
    .filter(row => row.student_id.trim() !== '')
    .map(row => {
      const consumption = parseFloat(row.class_consumption_this_month || '0') || 0;
      const poolCategory = consumption === 0 ? 'Pool 0' : consumption <= 7 ? 'Pool 1-7' : 'Pool 8+';

      const fixedStatus = (() => {
        const val = row.fixed_status?.trim();
        if (!val) return undefined;
        const lower = val.toLowerCase();
        if (lower === 'fixed' || lower === 'yes' || lower === '1') return 'fixed';
        if (lower === 'unfixed' || lower === 'no' || lower === '0') return 'unfixed';
        return lower;
      })();

      return {
        student_id: row.student_id.trim(),
        student_name: row.student_name?.trim() || undefined,
        cm_name: row.cm_name?.trim() || undefined,
        team_name: row.team_name?.trim() || undefined,
        class_consumption_this_month: consumption,
        class_consumption_total: parseFloat(row.class_consumption_total || '0') || 0,
        pool_category: poolCategory,
        follow_up_status: row.follow_up_status?.trim() || undefined,
        last_contact_date: row.last_contact_date?.trim() || undefined,
        student_level: row.student_level?.trim() || undefined,
        fixed_status: fixedStatus,
      };
    });
}

// Normalize header: lowercase, strip spaces/underscores/parens/special chars
const normalizeHeader = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,\n\r\t]/g, '');

// Map common Excel header names to our column keys
const HEADER_ALIASES: Record<string, ColumnKey> = {
  'studentid': 'student_id',
  'id': 'student_id',
  'sid': 'student_id',
  'studentname': 'student_name',
  'name': 'student_name',
  'studentlevel': 'student_level',
  'level': 'student_level',
  'currentlevel': 'student_level',
  'thelastcurrentnameofthelpemployeeassigned': 'cm_name',
  'thelastcurrentnameofthelpassigned': 'cm_name',
  'cmname': 'cm_name',
  'crmname': 'cm_name',
  'lpemployeename': 'cm_name',
  'lpemployee': 'cm_name',
  'lpname': 'cm_name',
  'agent': 'cm_name',
  'lastcurrentassignedlpemployeegroupname': 'team_name',
  'lpgroupname': 'team_name',
  'teamname': 'team_name',
  'team': 'team_name',
  'classconsumptionthismonth': 'class_consumption_this_month',
  'classconsumptionlastmonth': 'class_consumption_this_month',
  'classconsumptionmonth': 'class_consumption_this_month',
  'totalnumberofcards': 'class_consumption_total',
  'classconsumptiontotal': 'class_consumption_total',
  'totalconsumption': 'class_consumption_total',
  'totalcards': 'class_consumption_total',
  'followupstatus': 'follow_up_status',
  'status': 'follow_up_status',
  'followup': 'follow_up_status',
  'lastcontactdate': 'last_contact_date',
  'lastcontact': 'last_contact_date',
  'lplastnotetime': 'last_contact_date',
  'fixed': 'fixed_status',
  'unfixed': 'fixed_status',
  'fixedunfixed': 'fixed_status',
  'fixstatus': 'fixed_status',
};

function parsePastedText(text: string): WorksheetRow[] {
  const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length === 0) return [];

  // Detect if first line is a header row by checking for known header patterns
  const firstLine = lines[0];
  const firstLineCells = firstLine.split('\t');
  const normalizedFirstCells = firstLineCells.map(c => normalizeHeader(c.trim()));

  // Check if the first row looks like headers
  const knownHeaderKeys = new Set(Object.keys(HEADER_ALIASES));
  const columnKeys = new Set(WORKSHEET_COLUMNS.map(c => c.key));
  const headerMatchCount = normalizedFirstCells.filter(
    cell => knownHeaderKeys.has(cell) || columnKeys.has(cell)
  ).length;

  const hasHeaders = headerMatchCount >= 2;

  if (hasHeaders) {
    // Map headers to column keys
    const columnMap: (ColumnKey | null)[] = normalizedFirstCells.map(cell => {
      if (columnKeys.has(cell as ColumnKey)) return cell as ColumnKey;
      return HEADER_ALIASES[cell] || null;
    });

    const dataLines = lines.slice(1);
    return dataLines.map(line => {
      const cells = line.split('\t');
      const row = createEmptyRow();
      cells.forEach((cell, idx) => {
        const key = columnMap[idx];
        if (key) {
          row[key] = cell.trim();
        }
      });
      return row;
    });
  } else {
    // No headers detected — map columns positionally to our defined columns
    return lines.map(line => {
      const cells = line.split('\t');
      const row = createEmptyRow();
      WORKSHEET_COLUMNS.forEach((col, idx) => {
        if (idx < cells.length) {
          row[col.key] = cells[idx].trim();
        }
      });
      return row;
    });
  }
}

function downloadCSVTemplate() {
  const headers = WORKSHEET_COLUMNS.map(c => c.label);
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
  const [worksheetRows, setWorksheetRows] = useState<WorksheetRow[]>(() =>
    Array.from({ length: 5 }, () => createEmptyRow())
  );
  const [pasteText, setPasteText] = useState('');
  const [showPasteArea, setShowPasteArea] = useState(true);
  const pasteRef = useRef<HTMLTextAreaElement>(null);

  const validRows = worksheetRows.filter(r => r.student_id.trim() !== '');

  const handlePasteFromTextarea = useCallback(() => {
    if (!pasteText.trim()) {
      toast.error('Nothing to paste. Copy data from your Excel sheet and paste it in the text area.');
      return;
    }

    const parsed = parsePastedText(pasteText);
    if (parsed.length === 0) {
      toast.error('Could not parse any data from the pasted text.');
      return;
    }

    setWorksheetRows(parsed);
    setShowPasteArea(false);
    setPasteText('');

    const validCount = parsed.filter(r => r.student_id.trim() !== '').length;
    toast.success(`Loaded ${validCount} leads into the worksheet. Review and click "Seed Data" to import.`);
  }, [pasteText]);

  const handlePasteOnGrid = useCallback((e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text');
    if (!text.trim()) return;

    // If pasting multi-line content on the grid, parse and replace
    if (text.includes('\t') || text.split(/\r?\n/).filter(l => l.trim()).length > 1) {
      e.preventDefault();
      const parsed = parsePastedText(text);
      if (parsed.length > 0) {
        setWorksheetRows(parsed);
        const validCount = parsed.filter(r => r.student_id.trim() !== '').length;
        toast.success(`Pasted ${validCount} leads into the worksheet.`);
      }
    }
  }, []);

  const updateCell = useCallback((rowIdx: number, key: ColumnKey, value: string) => {
    setWorksheetRows(prev => {
      const next = [...prev];
      next[rowIdx] = { ...next[rowIdx], [key]: value };
      return next;
    });
  }, []);

  const addRow = useCallback(() => {
    setWorksheetRows(prev => [...prev, createEmptyRow()]);
  }, []);

  const removeRow = useCallback((idx: number) => {
    setWorksheetRows(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const clearWorksheet = useCallback(() => {
    setWorksheetRows(Array.from({ length: 5 }, () => createEmptyRow()));
    setResult(null);
    setShowPasteArea(true);
    setPasteText('');
  }, []);

  const handleImport = async () => {
    const leads = parseWorksheetToLeads(worksheetRows);

    if (leads.length === 0) {
      toast.error('No valid leads to import. Ensure at least one row has a Student ID.');
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setResult(null);
    const startTime = Date.now();

    const importResult: ImportResult = {
      total: leads.length,
      imported: 0,
      updated: 0,
      failed: 0,
      removed: 0,
      profilesCreated: 0,
      profilesUpdated: 0,
      errors: [],
    };

    const batchSize = 50;

    // Phase 1: Import leads into leads_database
    setProgressLabel('Seeding leads into database...');
    for (let i = 0; i < leads.length; i += batchSize) {
      const batch = leads.slice(i, i + batchSize);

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
              pool_category: lead.pool_category,
              follow_up_status: lead.follow_up_status,
              last_contact_date: lead.last_contact_date ? new Date(lead.last_contact_date).toISOString().split('T')[0] : null,
              student_level: lead.student_level,
              fixed_status: lead.fixed_status || null,
              import_batch_id: crypto.randomUUID(),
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

      setProgress(Math.round(((i + batch.length) / leads.length) * 40));
    }

    // Phase 2: Smart sync — link leads to customer profiles by student_id and customer_id
    setProgressLabel('Linking to customer profiles by Student ID...');

    const uniqueCrmNames = [...new Set(leads.map(l => l.cm_name).filter(Boolean))] as string[];
    const crmToUserId = new Map<string, string>();

    if (uniqueCrmNames.length > 0) {
      const { data: profileMatches } = await supabase
        .from('profiles')
        .select('user_id, crm_name')
        .not('crm_name', 'is', null);

      if (profileMatches) {
        for (const p of profileMatches) {
          if (p.crm_name) {
            crmToUserId.set(p.crm_name.toLowerCase(), p.user_id);
          }
        }
      }
    }

    for (let i = 0; i < leads.length; i += batchSize) {
      const batch = leads.slice(i, i + batchSize);

      for (const lead of batch) {
        if (!lead.cm_name) continue;

        const userId = crmToUserId.get(lead.cm_name.toLowerCase());
        if (!userId) continue;

        try {
          // Look up existing customer profile by student_id + created_by (agent owner)
          const { data: existing } = await supabase
            .from('customers')
            .select('id')
            .eq('student_id', lead.student_id)
            .eq('created_by', userId)
            .maybeSingle();

          if (existing) {
            // Update existing customer profile linked by customer id
            const { error } = await supabase
              .from('customers')
              .update({
                student_level: lead.student_level || null,
                class_consumption_pct: lead.class_consumption_this_month ?? null,
                pool_category: lead.pool_category || null,
                updated_at: new Date().toISOString(),
              })
              .eq('id', existing.id);

            if (!error) importResult.profilesUpdated++;
          } else {
            // Create new customer profile linked by student_id to the agent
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
                created_by: userId,
              });

            if (!error) importResult.profilesCreated++;
          }
        } catch (err: any) {
          console.error('Profile sync error for', lead.student_id, err.message);
        }
      }

      setProgress(40 + Math.round(((i + batch.length) / leads.length) * 40));
    }

    // Phase 3: Cleanup stale leads not in pasted data
    setProgressLabel('Cleaning up stale leads...');
    setProgress(80);
    const uploadedStudentIds = new Set(leads.map(l => l.student_id));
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
        source_endpoint: 'worksheet_paste',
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
      toast.success(`Seeded ${importResult.imported} leads. Removed ${importResult.removed} stale. Profiles: ${importResult.profilesCreated} created, ${importResult.profilesUpdated} updated.`);
    } else {
      toast.warning(`Seeded ${importResult.imported} leads (${importResult.failed} failed). Removed ${importResult.removed} stale. Profiles: ${importResult.profilesCreated} created, ${importResult.profilesUpdated} updated.`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Leads Database — Worksheet Import
        </CardTitle>
        <CardDescription>
          Paste leads data from Excel into the worksheet below. Data is seeded into the database and linked to customer profiles by Student ID.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={showPasteArea ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowPasteArea(!showPasteArea)}
          >
            <ClipboardPaste className="mr-2 h-4 w-4" />
            {showPasteArea ? 'Hide Paste Area' : 'Show Paste Area'}
          </Button>
          <Button variant="outline" size="sm" onClick={addRow}>
            <Plus className="mr-2 h-4 w-4" />
            Add Row
          </Button>
          <Button variant="ghost" size="sm" onClick={clearWorksheet}>
            <Trash2 className="mr-2 h-4 w-4" />
            Clear All
          </Button>
          <Button variant="ghost" size="sm" onClick={downloadCSVTemplate}>
            <Download className="mr-2 h-4 w-4" />
            CSV Template
          </Button>
          <div className="ml-auto">
            <Badge variant="outline">
              {validRows.length} valid lead{validRows.length !== 1 ? 's' : ''}
            </Badge>
          </div>
        </div>

        {/* Paste Area */}
        {showPasteArea && !result && (
          <div className="space-y-2">
            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium mb-1">How to paste from Excel:</p>
                <ol className="list-decimal ml-4 space-y-0.5">
                  <li>Open your Excel file and select the data (including headers)</li>
                  <li>Copy it (Ctrl+C / Cmd+C)</li>
                  <li>Click in the text area below and paste (Ctrl+V / Cmd+V)</li>
                  <li>Click "Load into Worksheet" to populate the grid</li>
                </ol>
                <p className="mt-1">Headers are auto-detected and mapped to the correct columns.</p>
              </div>
            </div>
            <Textarea
              ref={pasteRef}
              placeholder="Paste your Excel data here (tab-separated)...&#10;&#10;Example:&#10;Student ID&#9;Student Name&#9;Student Level&#9;LP Employee Name&#10;12345&#9;John Doe&#9;Level 3&#9;Agent Smith"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              className="min-h-[120px] font-mono text-xs"
            />
            <Button
              onClick={handlePasteFromTextarea}
              disabled={!pasteText.trim() || isImporting}
              className="w-full"
            >
              <ClipboardPaste className="mr-2 h-4 w-4" />
              Load into Worksheet
            </Button>
          </div>
        )}

        {/* Spreadsheet Grid */}
        {!result && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-1">
              <Table2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Worksheet</span>
              <span className="text-xs text-muted-foreground">(You can also paste directly into this grid)</span>
            </div>
            <ScrollArea className="border rounded-lg" style={{ maxHeight: '400px' }}>
              <div className="overflow-x-auto" onPaste={handlePasteOnGrid}>
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-muted z-10">
                    <tr>
                      <th className="px-2 py-2 text-left font-medium text-muted-foreground border-b w-8">#</th>
                      {WORKSHEET_COLUMNS.map(col => (
                        <th key={col.key} className="px-2 py-2 text-left font-medium text-muted-foreground border-b whitespace-nowrap">
                          {col.label}
                          {col.required && <span className="text-destructive ml-0.5">*</span>}
                        </th>
                      ))}
                      <th className="px-2 py-2 border-b w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {worksheetRows.map((row, rowIdx) => {
                      const hasStudentId = row.student_id.trim() !== '';
                      return (
                        <tr
                          key={rowIdx}
                          className={`border-b hover:bg-muted/30 ${!hasStudentId && rowIdx < worksheetRows.length ? 'opacity-60' : ''}`}
                        >
                          <td className="px-2 py-1 text-muted-foreground border-r bg-muted/30 text-center">
                            {rowIdx + 1}
                          </td>
                          {WORKSHEET_COLUMNS.map(col => (
                            <td key={col.key} className="px-0 py-0 border-r">
                              <input
                                type="text"
                                value={row[col.key]}
                                onChange={(e) => updateCell(rowIdx, col.key, e.target.value)}
                                className={`w-full px-2 py-1.5 bg-transparent border-0 outline-none focus:bg-primary/5 text-xs ${
                                  col.required && !row[col.key].trim() ? 'bg-destructive/5' : ''
                                }`}
                                placeholder={col.required ? 'Required' : '—'}
                              />
                            </td>
                          ))}
                          <td className="px-1 py-0">
                            <button
                              onClick={() => removeRow(rowIdx)}
                              className="p-1 text-muted-foreground hover:text-destructive rounded"
                              title="Remove row"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Seed Button */}
        {validRows.length > 0 && !isImporting && !result && (
          <Button
            onClick={handleImport}
            disabled={isImporting}
            className="w-full"
            size="lg"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Seed {validRows.length} Lead{validRows.length !== 1 ? 's' : ''} & Link to Customer Profiles
          </Button>
        )}

        {/* Validation Message */}
        {validRows.length === 0 && worksheetRows.length > 0 && !result && !showPasteArea && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            No rows have a Student ID. Fill in at least one Student ID to enable import.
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
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <span className="font-medium text-sm">Import Complete — Data Seeded & Linked</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.imported}</p>
                <p className="text-xs text-muted-foreground">Leads Seeded</p>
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
            </div>

            <div className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-3 space-y-1">
              <p><strong>How data was linked:</strong></p>
              <ul className="list-disc ml-4 space-y-0.5">
                <li>Each lead was matched by <strong>Student ID</strong> in the leads database (upsert)</li>
                <li>LP Employee names were matched to agent profiles by <strong>CRM Name</strong></li>
                <li>Customer profiles were created/updated and linked by <strong>Student ID + Customer ID</strong> to the agent</li>
              </ul>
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
              onClick={clearWorksheet}
            >
              Start New Import
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import Papa from 'papaparse';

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
}

interface ImportResult {
  total: number;
  imported: number;
  updated: number;
  failed: number;
  errors: string[];
}

export function LeadsImporter() {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewData, setPreviewData] = useState<LeadRecord[]>([]);

  const parseExcelData = (data: any[]): LeadRecord[] => {
    return data.map(row => {
      // Try to match common column names
      const findValue = (keys: string[]) => {
        for (const key of keys) {
          const found = Object.keys(row).find(k => 
            k.toLowerCase().replace(/[_\s]/g, '') === key.toLowerCase().replace(/[_\s]/g, '')
          );
          if (found && row[found]) return row[found];
        }
        return undefined;
      };

      return {
        student_id: findValue(['studentid', 'student_id', 'id', 'sid']) || '',
        student_name: findValue(['studentname', 'student_name', 'name']),
        cm_name: findValue(['cmname', 'cm_name', 'crm', 'crmname', 'agent', 'thelastcurrentnameofthelpassigned', 'thelastcurrentnameofthelpemployeeassigned', 'lpemployee', 'lpname']),
        team_name: findValue(['teamname', 'team_name', 'team']),
        class_consumption_this_month: parseFloat(findValue(['classconsumptionthismonth', 'class_consumption_this_month', 'consumption', 'monthconsumption', 'classconsumptionlastmonth', 'class_consumption_last_month'])) || 0,
        class_consumption_total: parseFloat(findValue(['classconsumptiontotal', 'class_consumption_total', 'totalconsumption'])) || 0,
        pool_category: findValue(['poolcategory', 'pool_category', 'pool', 'category']),
        follow_up_status: findValue(['followupstatus', 'follow_up_status', 'status', 'followup']),
        last_contact_date: findValue(['lastcontactdate', 'last_contact_date', 'lastcontact']),
        student_level: findValue(['studentlevel', 'student_level', 'level', 'currentlevel']),
      };
    }).filter(lead => lead.student_id);
  };

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setResult(null);
    setProgress(0);

    // Check file type
    const isCSV = file.name.endsWith('.csv');
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    if (!isCSV && !isExcel) {
      toast.error('Please upload a CSV or Excel file');
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const leads = parseExcelData(results.data);
        setPreviewData(leads.slice(0, 10));
        toast.success(`Parsed ${leads.length} leads. Ready to import.`);
      },
      error: (error) => {
        toast.error(`Failed to parse file: ${error.message}`);
      }
    });
  }, []);

  const handleImport = async () => {
    if (previewData.length === 0) {
      toast.error('No data to import');
      return;
    }

    const fileInput = document.getElementById('leads-file') as HTMLInputElement;
    const file = fileInput?.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setProgress(0);
    setResult(null);

    const importResult: ImportResult = {
      total: 0,
      imported: 0,
      updated: 0,
      failed: 0,
      errors: []
    };

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const leads = parseExcelData(results.data);
        importResult.total = leads.length;

        const { data: { user } } = await supabase.auth.getUser();
        const batchId = crypto.randomUUID();

        // Process in batches
        const batchSize = 50;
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
                  import_batch_id: batchId,
                  import_date: new Date().toISOString().split('T')[0],
                  updated_at: new Date().toISOString()
                }, {
                  onConflict: 'student_id'
                });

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

          setProgress(Math.round(((i + batch.length) / leads.length) * 100));
        }

        setResult(importResult);
        setIsImporting(false);
        
        if (importResult.failed === 0) {
          toast.success(`Successfully imported ${importResult.imported} leads`);
        } else {
          toast.warning(`Imported ${importResult.imported} leads, ${importResult.failed} failed`);
        }
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Leads Database Import
        </CardTitle>
        <CardDescription>
          Upload daily leads data from Excel/CSV files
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
          <Button 
            variant="outline" 
            onClick={() => document.getElementById('leads-file')?.click()}
            disabled={isImporting}
          >
            <Upload className="mr-2 h-4 w-4" />
            Select File
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Supported formats: CSV, Excel (.xlsx, .xls)
          </p>
        </div>

        {/* Preview */}
        {previewData.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Preview (first 10 records)</h4>
            <ScrollArea className="h-[200px] border rounded-lg">
              <div className="p-2 space-y-2">
                {previewData.map((lead, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                    <div>
                      <p className="font-medium text-sm">{lead.student_name || lead.student_id}</p>
                      <p className="text-xs text-muted-foreground">
                        ID: {lead.student_id} • CM: {lead.cm_name || 'N/A'}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline">{lead.pool_category || 'No Pool'}</Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        Consumption: {lead.class_consumption_this_month || 0}%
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
              {isImporting ? 'Importing...' : 'Import All Leads'}
            </Button>
          </div>
        )}

        {/* Progress */}
        {isImporting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">
              Importing... {progress}%
            </p>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.imported}</p>
                <p className="text-xs text-muted-foreground">Imported</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-warning">{result.updated}</p>
                <p className="text-xs text-muted-foreground">Updated</p>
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
                  {result.errors.length > 10 && (
                    <p className="text-xs text-muted-foreground">
                      ...and {result.errors.length - 10} more
                    </p>
                  )}
                </ScrollArea>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

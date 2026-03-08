import { useState, useCallback, useRef } from 'react';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, XCircle, Loader2, X, FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useMetricsImport, ParsedRow, ImportType } from '@/hooks/useMetricsImport';
import { cn } from '@/lib/utils';

interface MetricsExcelImporterProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportComplete?: () => void;
}

const importTypeLabels: Record<ImportType, { label: string; description: string; color: string }> = {
  class_consumption: { 
    label: 'Class Consumption', 
    description: 'Total leads and class consumption percentages',
    color: 'bg-blue-500/10 text-blue-500' 
  },
  sop: { 
    label: 'SOP Report', 
    description: 'First call, absence, and class interruption SOPs',
    color: 'bg-orange-500/10 text-orange-500' 
  },
  referrals: { 
    label: 'Referrals', 
    description: 'Leads and paid referral targets and achievements',
    color: 'bg-green-500/10 text-green-500' 
  },
  iur: {
    label: 'IUR Achievement',
    description: 'Intensive Unit Review achievement percentages',
    color: 'bg-purple-500/10 text-purple-500'
  },
  unknown: { 
    label: 'Unknown Format', 
    description: 'Could not detect report type',
    color: 'bg-muted text-muted-foreground' 
  },
};

export function MetricsExcelImporter({ open, onOpenChange, onImportComplete }: MetricsExcelImporterProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [step, setStep] = useState<'upload' | 'preview' | 'importing'>('upload');

  const {
    isLoading,
    parsedData,
    importType,
    parseFile,
    importToDatabase,
    clearData,
    matchedCount,
    unmatchedCount,
  } = useMetricsImport();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      await processFile(files[0]);
    }
  }, []);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await processFile(files[0]);
    }
  }, []);

  const processFile = async (file: File) => {
    const validTypes = ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'];
    const extension = file.name.split('.').pop()?.toLowerCase();
    
    if (!validTypes.includes(file.type) && !['csv', 'xlsx', 'xls'].includes(extension || '')) {
      return;
    }

    setSelectedFile(file);
    await parseFile(file);
    setStep('preview');
  };

  const handleImport = async () => {
    if (!selectedFile) return;
    
    setStep('importing');
    const success = await importToDatabase(selectedFile.name);
    
    if (success) {
      onImportComplete?.();
      handleClose();
    } else {
      setStep('preview');
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setStep('upload');
    clearData();
    onOpenChange(false);
  };

  const renderStatusIcon = (status: ParsedRow['matchStatus']) => {
    switch (status) {
      case 'matched':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'unmatched':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-destructive" />;
    }
  };

  const renderPreviewValue = (row: ParsedRow) => {
    if (importType === 'class_consumption') {
      return `${row.totalLeads || 0} leads, ${row.class12PlusPct?.toFixed(1) || 0}% class 12+`;
    }
    if (importType === 'sop') {
      return `FC: ${row.sopFirstCallPct?.toFixed(1) || 0}%, Total: ${row.sopTotalScore?.toFixed(1) || 0}`;
    }
    if (importType === 'referrals') {
      if (row.referralSubmissions !== undefined) {
        const showUpRate = row.referralSubmissions > 0 ? ((row.referralShowUp || 0) / row.referralSubmissions * 100).toFixed(1) : '0.0';
        const convRate = row.referralSubmissions > 0 ? ((row.referralPaidCount || 0) / row.referralSubmissions * 100).toFixed(1) : '0.0';
        return `Sub: ${row.referralSubmissions}, Show: ${row.referralShowUp || 0}, Paid: ${row.referralPaidCount || 0}, Conv: ${convRate}%`;
      }
      return `Leads: ${row.referralLeadsAchieved || 0}/${row.referralLeadsTarget || 0}, Paid: ${row.referralPaidAchieved || 0}/${row.referralPaidTarget || 0}`;
    }
    if (importType === 'iur') {
      return `Class Coverage Rate: ${row.iurClassCoverageRate?.toFixed(1) || 0}%`;
    }
    return '-';
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Import Metrics Data
          </DialogTitle>
          <DialogDescription>
            Upload Excel or CSV files to import Class Consumption, SOP, or Referral metrics
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div
            className={cn(
              "border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer",
              isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileSelect}
              className="hidden"
            />
            
            <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-medium text-lg mb-2">Drop your file here</h3>
            <p className="text-sm text-muted-foreground mb-4">
              or click to browse. Supports CSV, XLSX, and XLS files.
            </p>
            
            <div className="flex flex-wrap justify-center gap-2">
              {(['class_consumption', 'sop', 'referrals', 'iur'] as const).map(type => (
                <Badge key={type} variant="outline" className={importTypeLabels[type].color}>
                  {importTypeLabels[type].label}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 overflow-y-auto flex-1 min-h-0">
            {/* File Info */}
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium">{selectedFile?.name}</p>
                  <Badge className={importTypeLabels[importType].color}>
                    {importTypeLabels[importType].label}
                  </Badge>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => { setStep('upload'); clearData(); }}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Match Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-muted/30">
                <p className="text-2xl font-bold">{parsedData.length}</p>
                <p className="text-sm text-muted-foreground">Total Rows</p>
              </div>
              <div className="p-3 rounded-lg bg-green-500/10">
                <p className="text-2xl font-bold text-green-600">{matchedCount}</p>
                <p className="text-sm text-muted-foreground">Matched</p>
              </div>
              <div className="p-3 rounded-lg bg-yellow-500/10">
                <p className="text-2xl font-bold text-yellow-600">{unmatchedCount}</p>
                <p className="text-sm text-muted-foreground">Unmatched</p>
              </div>
            </div>

            {/* Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>Match Rate</span>
                <span>{parsedData.length > 0 ? Math.round((matchedCount / parsedData.length) * 100) : 0}%</span>
              </div>
              <Progress value={parsedData.length > 0 ? (matchedCount / parsedData.length) * 100 : 0} />
            </div>

            {/* Preview Table */}
            <ScrollArea className="h-[300px] border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">Status</TableHead>
                    <TableHead>CRM Name</TableHead>
                    <TableHead>Team</TableHead>
                    <TableHead>Matched To</TableHead>
                    <TableHead>Values</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedData.slice(0, 50).map((row, idx) => (
                    <TableRow key={idx} className={row.matchStatus === 'unmatched' ? 'bg-yellow-500/5' : ''}>
                      <TableCell>{renderStatusIcon(row.matchStatus)}</TableCell>
                      <TableCell className="font-medium">{row.crmName}</TableCell>
                      <TableCell className="text-muted-foreground">{row.teamName}</TableCell>
                      <TableCell>
                        {row.matchedProfileName || (
                          <span className="text-muted-foreground italic">No match</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {renderPreviewValue(row)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {parsedData.length > 50 && (
                <p className="text-center text-sm text-muted-foreground py-2">
                  Showing first 50 of {parsedData.length} rows
                </p>
              )}
            </ScrollArea>

            {unmatchedCount > 0 && (
              <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                <p className="text-sm text-yellow-700 dark:text-yellow-400">
                  <AlertCircle className="h-4 w-4 inline mr-2" />
                  {unmatchedCount} rows have CRM names that don't match any profile. 
                  These will be skipped during import. Make sure profile CRM names are up to date.
                </p>
              </div>
            )}
          </div>
        )}

        {step === 'importing' && (
          <div className="py-12 text-center">
            <Loader2 className="h-12 w-12 mx-auto animate-spin text-primary mb-4" />
            <p className="text-lg font-medium">Importing {matchedCount} records...</p>
            <p className="text-sm text-muted-foreground">This may take a moment</p>
          </div>
        )}

        <DialogFooter>
          {step === 'upload' && (
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
          )}
          
          {step === 'preview' && (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button 
                onClick={handleImport} 
                disabled={isLoading || matchedCount === 0}
              >
                {isLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                Import {matchedCount} Records
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

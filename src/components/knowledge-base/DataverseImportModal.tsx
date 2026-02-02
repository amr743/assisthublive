import { useState, useCallback } from 'react';
import Papa from 'papaparse';
import { Upload, FileText, Download, AlertCircle, CheckCircle2, X, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const VALID_CATEGORIES = ['service-calls', 'sales', 'technical', 'customer-management', 'policies'];

interface ParsedArticle {
  title: string;
  content: string;
  category: string;
  tags: string[];
  is_published: boolean;
  isValid: boolean;
  errors: string[];
}

interface DataverseImportModalProps {
  onImportComplete: () => void;
  existingArticleNumbers: string[];
}

export function DataverseImportModal({ onImportComplete, existingArticleNumbers }: DataverseImportModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedArticles, setParsedArticles] = useState<ParsedArticle[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);

  const validateArticle = (row: Record<string, string>): ParsedArticle => {
    const errors: string[] = [];
    
    const title = row.title?.trim() || '';
    const content = row.content?.trim() || '';
    const category = row.category?.trim().toLowerCase() || '';
    const tagsStr = row.tags?.trim() || '';
    const isPublishedStr = row.is_published?.trim().toLowerCase() || 'false';

    if (!title) errors.push('Title is required');
    if (title.length > 200) errors.push('Title must be less than 200 characters');
    if (!content) errors.push('Content is required');
    if (!category) errors.push('Category is required');
    if (category && !VALID_CATEGORIES.includes(category)) {
      errors.push(`Invalid category. Must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }

    const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(Boolean) : [];
    const is_published = isPublishedStr === 'true';

    return {
      title,
      content,
      category,
      tags,
      is_published,
      isValid: errors.length === 0,
      errors
    };
  };

  const handleFileSelect = useCallback((file: File) => {
    if (!file.name.endsWith('.csv')) {
      toast.error('Please upload a CSV file');
      return;
    }

    setFileName(file.name);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const articles = results.data.map((row) => validateArticle(row as Record<string, string>));
        setParsedArticles(articles);
      },
      error: (error) => {
        toast.error(`Failed to parse CSV: ${error.message}`);
      }
    });
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const generateArticleNumber = (index: number): string => {
    const existingNumbers = existingArticleNumbers
      .map(n => parseInt(n.replace('KB-', '')))
      .filter(n => !isNaN(n));
    const maxNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
    return `KB-${String(maxNumber + 1 + index).padStart(3, '0')}`;
  };

  const handleImport = async () => {
    const validArticles = parsedArticles.filter(a => a.isValid);
    if (validArticles.length === 0) {
      toast.error('No valid articles to import');
      return;
    }

    setIsImporting(true);
    setImportProgress(0);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('You must be logged in to import articles');
        return;
      }

      const articlesToInsert = validArticles.map((article, index) => ({
        title: article.title,
        content: article.content,
        category: article.category,
        tags: article.tags,
        is_published: article.is_published,
        article_number: generateArticleNumber(index),
        created_by: user.id
      }));

      // Batch insert
      const batchSize = 50;
      let insertedCount = 0;

      for (let i = 0; i < articlesToInsert.length; i += batchSize) {
        const batch = articlesToInsert.slice(i, i + batchSize);
        const { error } = await supabase.from('knowledge_articles').insert(batch);
        
        if (error) throw error;
        
        insertedCount += batch.length;
        setImportProgress((insertedCount / articlesToInsert.length) * 100);
      }

      toast.success(`Successfully imported ${insertedCount} articles`);
      setIsOpen(false);
      setParsedArticles([]);
      setFileName(null);
      onImportComplete();
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Failed to import articles');
    } finally {
      setIsImporting(false);
      setImportProgress(0);
    }
  };

  const downloadTemplate = () => {
    const template = 'title,content,category,tags,is_published\n"How to schedule a class","Step 1: Open the scheduling page...","service-calls","scheduling,booking",false\n"Referral program guide","Our referral program offers...","sales","referral,rewards",true';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'knowledge_articles_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const validCount = parsedArticles.filter(a => a.isValid).length;
  const invalidCount = parsedArticles.filter(a => !a.isValid).length;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="shadow-sm">
          <Upload className="mr-2 h-4 w-4" />
          Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Import Knowledge Articles from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV file to bulk import articles into the Knowledge Base
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Download Template Button */}
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="mr-2 h-4 w-4" />
            Download CSV Template
          </Button>

          {/* File Upload Area */}
          {!fileName && (
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-sm text-muted-foreground mb-2">
                Drag and drop your CSV file here, or
              </p>
              <label className="cursor-pointer">
                <span className="text-primary hover:underline">browse to upload</span>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileInput}
                />
              </label>
            </div>
          )}

          {/* File Selected */}
          {fileName && !isImporting && (
            <>
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  <span className="font-medium">{fileName}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFileName(null);
                    setParsedArticles([]);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Summary */}
              <div className="flex gap-4">
                <Badge variant="outline" className="text-sm">
                  Total: {parsedArticles.length} articles
                </Badge>
                <Badge variant="default" className="text-sm bg-success">
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  Valid: {validCount}
                </Badge>
                {invalidCount > 0 && (
                  <Badge variant="destructive" className="text-sm">
                    <AlertCircle className="mr-1 h-3 w-3" />
                    Invalid: {invalidCount}
                  </Badge>
                )}
              </div>

              {/* Preview Table */}
              <ScrollArea className="h-[300px] border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">Status</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Tags</TableHead>
                      <TableHead>Published</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedArticles.map((article, idx) => (
                      <TableRow key={idx} className={!article.isValid ? 'bg-destructive/10' : ''}>
                        <TableCell>
                          {article.isValid ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <div className="relative group">
                              <AlertCircle className="h-4 w-4 text-destructive" />
                              <div className="absolute left-6 top-0 z-50 hidden group-hover:block bg-popover border rounded-md p-2 shadow-md w-64">
                                <ul className="text-xs text-destructive space-y-1">
                                  {article.errors.map((err, i) => (
                                    <li key={i}>• {err}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-medium max-w-[200px] truncate">
                          {article.title || <span className="text-muted-foreground italic">Empty</span>}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {article.category || 'N/A'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {article.tags.length > 0 ? article.tags.join(', ') : '-'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={article.is_published ? 'default' : 'secondary'} className="text-xs">
                            {article.is_published ? 'Yes' : 'No'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>

              {/* Import Button */}
              <Button
                onClick={handleImport}
                disabled={validCount === 0}
                className="w-full"
              >
                Import {validCount} Valid Article{validCount !== 1 ? 's' : ''}
              </Button>
            </>
          )}

          {/* Import Progress */}
          {isImporting && (
            <div className="space-y-4 py-8">
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span className="text-sm font-medium">Importing articles...</span>
              </div>
              <Progress value={importProgress} className="h-2" />
              <p className="text-center text-xs text-muted-foreground">
                {Math.round(importProgress)}% complete
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState, useEffect } from 'react';
import { History, Download, Calendar } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface HistoryRow {
  id: string;
  snapshot_date: string;
  agent_count: number;
  created_at: string;
  report_data: any;
}

export function DPRHistoryExport() {
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchHistory();
  }, [dateFrom, dateTo]);

  const fetchHistory = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('dpr_report_history')
      .select('id, snapshot_date, agent_count, created_at, report_data')
      .gte('snapshot_date', dateFrom)
      .lte('snapshot_date', dateTo)
      .order('snapshot_date', { ascending: false });

    if (error) {
      console.error('Error fetching history:', error);
    } else {
      setHistory(data || []);
    }
    setLoading(false);
  };

  const exportSnapshot = (row: HistoryRow) => {
    try {
      const reportData = row.report_data as any[];
      if (!reportData || reportData.length === 0) {
        toast.error('No data in this snapshot');
        return;
      }

      const headers = Object.keys(reportData[0]);
      const csvRows = [
        headers.join(','),
        ...reportData.map(r => headers.map(h => {
          const val = r[h];
          return typeof val === 'string' && val.includes(',') ? `"${val}"` : val ?? '';
        }).join(','))
      ];

      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DPR_History_${row.snapshot_date}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported snapshot for ${row.snapshot_date}`);
    } catch (err) {
      toast.error('Export failed');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          DPR Report History
        </CardTitle>
        <CardDescription>View and export historical DPR snapshots by date</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end gap-4">
          <div className="space-y-1">
            <Label className="text-xs">From</Label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To</Label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
          <Button variant="outline" size="sm" onClick={fetchHistory}>
            <Calendar className="h-4 w-4 mr-1" /> Filter
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-6 text-muted-foreground">Loading history...</div>
        ) : history.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">No snapshots found for the selected date range.</div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-center">Agents</TableHead>
                  <TableHead className="text-center">Saved At</TableHead>
                  <TableHead className="text-right">Export</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map(row => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.snapshot_date}</TableCell>
                    <TableCell className="text-center">{row.agent_count}</TableCell>
                    <TableCell className="text-center text-xs text-muted-foreground">
                      {new Date(row.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => exportSnapshot(row)}>
                        <Download className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

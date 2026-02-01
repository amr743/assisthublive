import { useState } from 'react';
import { Plus, MessageCircle, Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

interface Remark {
  id: string;
  remark_text: string;
  created_at: string;
  agent_id: string;
}

interface CaseRemarksProps {
  customerId: string;
  remarks: Remark[];
  onRemarksChange: (remarks: Remark[]) => void;
}

export function CaseRemarks({ customerId, remarks, onRemarksChange }: CaseRemarksProps) {
  const { user } = useAuth();
  const [isAdding, setIsAdding] = useState(false);
  const [newRemark, setNewRemark] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleAddRemark = async () => {
    if (!newRemark.trim() || !user) return;

    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from('customer_remarks')
        .insert({
          customer_id: customerId,
          agent_id: user.id,
          remark_text: newRemark.trim(),
        })
        .select()
        .single();

      if (error) throw error;

      onRemarksChange([data as Remark, ...remarks]);
      setNewRemark('');
      setIsAdding(false);
      toast({
        title: "Remark Added",
        description: "Case remark has been saved",
      });
    } catch (error) {
      console.error('Add remark error:', error);
      toast({
        title: "Error",
        description: "Failed to add remark",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRemark = async (remarkId: string) => {
    try {
      const { error } = await supabase
        .from('customer_remarks')
        .delete()
        .eq('id', remarkId);

      if (error) throw error;

      onRemarksChange(remarks.filter(r => r.id !== remarkId));
      toast({
        title: "Deleted",
        description: "Remark has been removed",
      });
    } catch (error) {
      console.error('Delete remark error:', error);
      toast({
        title: "Error",
        description: "Failed to delete remark",
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageCircle className="h-4 w-4 text-primary" />
            Case Remarks
          </CardTitle>
          {!isAdding && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setIsAdding(true)}
              className="gap-1"
            >
              <Plus className="h-4 w-4" />
              Add Remark
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add New Remark Form */}
        {isAdding && (
          <div className="space-y-2 p-3 bg-muted/50 rounded-lg">
            <Textarea
              placeholder="Enter your case remark..."
              value={newRemark}
              onChange={(e) => setNewRemark(e.target.value)}
              className="min-h-[80px]"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsAdding(false);
                  setNewRemark('');
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleAddRemark}
                disabled={isSaving || !newRemark.trim()}
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : null}
                Save Remark
              </Button>
            </div>
          </div>
        )}

        {/* Remarks List */}
        <ScrollArea className="h-[250px]">
          {remarks.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No case remarks yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {remarks.map((remark) => (
                <div 
                  key={remark.id}
                  className="p-3 bg-muted/30 rounded-lg group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-foreground flex-1">
                      {remark.remark_text}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeleteRemark(remark.id)}
                    >
                      <Trash2 className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(new Date(remark.created_at), 'MMM d, yyyy • h:mm a')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

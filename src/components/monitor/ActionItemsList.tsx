import { useState } from 'react';
import { Plus, Trash2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

export interface ActionItem {
  id: string;
  action: string;
  due_in_days: number;
  measurable_outcome: string;
}

interface ActionItemsListProps {
  items: ActionItem[];
  onChange: (items: ActionItem[]) => void;
}

export function ActionItemsList({ items, onChange }: ActionItemsListProps) {
  const [newItem, setNewItem] = useState<Partial<ActionItem>>({
    action: '',
    due_in_days: 7,
    measurable_outcome: '',
  });

  const handleAddItem = () => {
    if (!newItem.action?.trim()) return;
    
    const item: ActionItem = {
      id: crypto.randomUUID(),
      action: newItem.action.trim(),
      due_in_days: newItem.due_in_days || 7,
      measurable_outcome: newItem.measurable_outcome?.trim() || '',
    };

    onChange([...items, item]);
    setNewItem({ action: '', due_in_days: 7, measurable_outcome: '' });
  };

  const handleRemoveItem = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
  };

  return (
    <div className="space-y-4">
      {/* Existing Items */}
      {items.length > 0 && (
        <div className="space-y-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{item.action}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Due in {item.due_in_days} days
                      </span>
                      {item.measurable_outcome && (
                        <span className="text-xs text-muted-foreground">
                          • {item.measurable_outcome}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    onClick={() => handleRemoveItem(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add New Item */}
      <Card className="border-dashed">
        <CardContent className="p-3 space-y-3">
          <Input
            placeholder="Action item..."
            value={newItem.action}
            onChange={(e) => setNewItem({ ...newItem, action: e.target.value })}
          />
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Measurable outcome..."
                value={newItem.measurable_outcome}
                onChange={(e) => setNewItem({ ...newItem, measurable_outcome: e.target.value })}
              />
            </div>
            <Input
              type="number"
              placeholder="Days"
              value={newItem.due_in_days}
              onChange={(e) => setNewItem({ ...newItem, due_in_days: parseInt(e.target.value) || 7 })}
              className="w-20"
            />
          </div>
          <Button onClick={handleAddItem} disabled={!newItem.action?.trim()} className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            Add Action Item
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

import { useState } from 'react';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface CoachingPoint {
  id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
}

interface CoachingPointsListProps {
  points: CoachingPoint[];
  onChange: (points: CoachingPoint[]) => void;
}

export function CoachingPointsList({ points, onChange }: CoachingPointsListProps) {
  const [newPoint, setNewPoint] = useState<Partial<CoachingPoint>>({
    title: '',
    description: '',
    priority: 'medium',
    category: 'general',
  });

  const handleAddPoint = () => {
    if (!newPoint.title?.trim()) return;
    
    const point: CoachingPoint = {
      id: crypto.randomUUID(),
      title: newPoint.title.trim(),
      description: newPoint.description?.trim() || '',
      priority: newPoint.priority || 'medium',
      category: newPoint.category || 'general',
    };

    onChange([...points, point]);
    setNewPoint({ title: '', description: '', priority: 'medium', category: 'general' });
  };

  const handleRemovePoint = (id: string) => {
    onChange(points.filter((p) => p.id !== id));
  };

  const priorityColors: Record<string, string> = {
    high: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    low: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  };

  return (
    <div className="space-y-4">
      {/* Existing Points */}
      {points.length > 0 && (
        <div className="space-y-2">
          {points.map((point) => (
            <Card key={point.id}>
              <CardContent className="p-3">
                <div className="flex items-start gap-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground mt-1 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium text-sm truncate">{point.title}</p>
                      <Badge className={priorityColors[point.priority]} variant="outline">
                        {point.priority}
                      </Badge>
                    </div>
                    {point.description && (
                      <p className="text-xs text-muted-foreground">{point.description}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    onClick={() => handleRemovePoint(point.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add New Point */}
      <Card className="border-dashed">
        <CardContent className="p-3 space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Coaching point title..."
              value={newPoint.title}
              onChange={(e) => setNewPoint({ ...newPoint, title: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && handleAddPoint()}
            />
            <Select
              value={newPoint.priority}
              onValueChange={(v) => setNewPoint({ ...newPoint, priority: v as 'high' | 'medium' | 'low' })}
            >
              <SelectTrigger className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Textarea
            placeholder="Description (optional)..."
            value={newPoint.description}
            onChange={(e) => setNewPoint({ ...newPoint, description: e.target.value })}
            className="min-h-[60px]"
          />
          <Button onClick={handleAddPoint} disabled={!newPoint.title?.trim()} className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            Add Coaching Point
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MultiSelectFilterProps {
  label: string;
  values: (number | string)[];
  selected: string[];
  onSelectionChange: (selected: string[]) => void;
  className?: string;
}

export function MultiSelectFilter({ label, values, selected, onSelectionChange, className }: MultiSelectFilterProps) {
  const toggleValue = (val: string) => {
    if (selected.includes(val)) {
      onSelectionChange(selected.filter(v => v !== val));
    } else {
      onSelectionChange([...selected, val]);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={`justify-between gap-2 ${className || 'w-[200px]'}`}>
          <span className="truncate">
            {selected.length === 0 ? label : `${label}`}
          </span>
          <span className="flex items-center gap-1">
            {selected.length > 0 && (
              <Badge variant="secondary" className="h-5 px-1.5 text-xs rounded-full">
                {selected.length}
              </Badge>
            )}
            <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[200px] max-h-[300px] overflow-y-auto">
        {selected.length > 0 && (
          <>
            <DropdownMenuCheckboxItem
              checked={false}
              onCheckedChange={() => onSelectionChange([])}
              onSelect={(e) => e.preventDefault()}
            >
              <span className="flex items-center gap-1 text-muted-foreground">
                <X className="h-3 w-3" /> Clear All
              </span>
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
          </>
        )}
        {values.map(v => (
          <DropdownMenuCheckboxItem
            key={v}
            checked={selected.includes(String(v))}
            onCheckedChange={() => toggleValue(String(v))}
            onSelect={(e) => e.preventDefault()}
          >
            {v}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

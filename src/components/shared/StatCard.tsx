import React from 'react';
import { Card } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  subtext,
  icon,
  accentClass,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  accentClass?: string;
}) {
  return (
    <Card className="p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className={cn('mt-1.5 text-2xl font-bold tracking-tight', accentClass)}>{value}</p>
          {subtext && <p className="mt-1 text-[11px] text-muted-foreground">{subtext}</p>}
        </div>
        {icon && <div className="rounded-lg bg-muted/80 p-2 text-muted-foreground">{icon}</div>}
      </div>
    </Card>
  );
}

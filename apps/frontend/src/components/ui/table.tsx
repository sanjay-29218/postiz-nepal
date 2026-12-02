import { ComponentProps, FC } from 'react';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Table: FC<ComponentProps<'table'>> = ({ className, ...props }) => (
  <div className="relative w-full overflow-x-auto rounded-lg border border-border">
    <table
      className={cn('w-full caption-bottom border-collapse text-sm', className)}
      {...props}
    />
  </div>
);

export const TableHeader: FC<ComponentProps<'thead'>> = ({
  className,
  ...props
}) => <thead className={cn('[&_tr]:bg-muted', className)} {...props} />;

export const TableBody: FC<ComponentProps<'tbody'>> = (props) => (
  <tbody {...props} />
);

export const TableRow: FC<ComponentProps<'tr'>> = ({ className, ...props }) => (
  <tr
    className={cn('transition-colors [tbody_&]:hover:bg-accent/60', className)}
    {...props}
  />
);

export const TableHead: FC<ComponentProps<'th'>> = ({
  className,
  ...props
}) => (
  <th
    className={cn(
      'h-10 whitespace-nowrap px-4 text-start align-middle text-xs font-medium text-muted-foreground',
      className
    )}
    {...props}
  />
);

export const TableCell: FC<ComponentProps<'td'>> = ({
  className,
  ...props
}) => (
  <td
    className={cn(
      'h-11 border-t border-border px-4 align-middle text-sm',
      className
    )}
    {...props}
  />
);

import { ComponentProps, FC } from 'react';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Label: FC<ComponentProps<'label'>> = ({ className, ...props }) => (
  <label
    className={cn(
      'text-sm font-medium leading-none text-foreground peer-disabled:opacity-50',
      className
    )}
    {...props}
  />
);

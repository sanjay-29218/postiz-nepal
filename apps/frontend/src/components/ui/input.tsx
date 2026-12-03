import { ComponentProps, FC } from 'react';
import { cn, fieldControl } from '@gitroom/frontend/components/ui/utils';

export const Input: FC<ComponentProps<'input'>> = ({
  className,
  type,
  ...props
}) => (
  <input
    type={type}
    className={cn('flex h-9 px-3 py-1', fieldControl, className)}
    {...props}
  />
);

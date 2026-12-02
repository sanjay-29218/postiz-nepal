import { ComponentProps, FC } from 'react';
import { cn, fieldControl } from '@gitroom/frontend/components/ui/utils';

export const Textarea: FC<ComponentProps<'textarea'>> = ({
  className,
  ...props
}) => (
  <textarea
    className={cn(
      'flex min-h-20 px-3 py-2 [field-sizing:content]',
      fieldControl,
      className
    )}
    {...props}
  />
);

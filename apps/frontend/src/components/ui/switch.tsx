import { FC } from 'react';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';

export const Switch: FC<BaseSwitch.Root.Props> = ({ className, ...props }) => (
  <BaseSwitch.Root
    className={cn(
      'inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full bg-foreground/20 p-0.5 transition-colors data-[checked]:bg-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
      focusRing,
      className
    )}
    {...props}
  >
    <BaseSwitch.Thumb className="size-4 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none data-[checked]:translate-x-4 rtl:data-[checked]:-translate-x-4" />
  </BaseSwitch.Root>
);

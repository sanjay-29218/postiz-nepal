import { FC } from 'react';
import { Slider as BaseSlider } from '@base-ui/react/slider';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';

export const Slider: FC<BaseSlider.Root.Props<number>> = ({
  className,
  ...props
}) => (
  <BaseSlider.Root className={cn('w-full', className)} {...props}>
    <BaseSlider.Control className="flex w-full touch-none select-none items-center py-2 data-[disabled]:opacity-50">
      <BaseSlider.Track className="relative h-1.5 w-full rounded-full bg-foreground/15">
        <BaseSlider.Indicator className="rounded-full bg-primary" />
        <BaseSlider.Thumb
          className={cn(
            'size-4 rounded-full border-2 border-primary bg-card shadow-sm',
            focusRing
          )}
        />
      </BaseSlider.Track>
    </BaseSlider.Control>
  </BaseSlider.Root>
);

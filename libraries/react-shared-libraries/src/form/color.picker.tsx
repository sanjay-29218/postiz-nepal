import { FC, useCallback, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { useFormContext } from 'react-hook-form';
import { Button } from './button';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { TranslatedLabel } from '../translation/translated-label';
import { Label } from '@gitroom/frontend/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@gitroom/frontend/components/ui/popover';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const ColorPicker: FC<{
  name: string;
  label: string;
  enabled: boolean;
  onChange?: (params: {
    target: {
      name: string;
      value: string;
    };
  }) => void;
  value?: string;
  canBeCancelled: boolean;
  translationKey?: string;
  translationParams?: Record<string, string | number>;
}> = (props) => {
  const {
    name,
    label,
    enabled,
    value,
    canBeCancelled,
    onChange,
    translationKey,
    translationParams,
  } = props;
  const form = useFormContext();
  const color = onChange
    ? {
        onChange,
      }
    : form.register(name);
  const watch = onChange ? value : form.watch(name);
  const [enabledState, setEnabledState] = useState(!!watch);
  const enable = useCallback(async () => {
    await color.onChange({
      target: {
        name,
        value: '#FFFFFF',
      },
    });
    setEnabledState(true);
  }, []);
  const cancel = useCallback(async () => {
    await color.onChange({
      target: {
        name,
        value: '',
      },
    });
    setEnabledState(false);
  }, []);

  const t = useT();

  if (!enabledState) {
    return (
      <div>
        <Button variant="outline" onClick={enable}>
          {t('enable_color_picker', 'Enable color picker')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {!!label && (
        <Label>
          <TranslatedLabel
            label={label}
            translationKey={translationKey}
            translationParams={translationParams}
          />
        </Label>
      )}
      {canBeCancelled && (
        <div>
          <Button variant="outline" onClick={cancel}>
            {t('cancel_the_color_picker', 'Cancel the color picker')}
          </Button>
        </div>
      )}
      <Popover>
        <PopoverTrigger
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'w-fit justify-start gap-2 px-3 tabular-nums data-[popup-open]:bg-accent'
          )}
        >
          <span
            className="size-4 rounded-sm border border-border"
            style={{
              backgroundColor: watch,
            }}
          />
          {watch}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-3">
          <HexColorPicker
            color={watch}
            onChange={(value) =>
              color.onChange({
                target: {
                  name,
                  value,
                },
              })
            }
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};

'use client';

import { forwardRef, useCallback } from 'react';
import { useFormContext } from 'react-hook-form';
import { Checkbox as UiCheckbox } from '@gitroom/frontend/components/ui/checkbox';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Checkbox = forwardRef<
  null,
  {
    checked?: boolean;
    disableForm?: boolean;
    name?: string;
    className?: string;
    label?: string;
    onChange?: (event: {
      target: {
        name?: string;
        value: boolean;
      };
    }) => void;
    variant?: 'default' | 'hollow';
  }
>((props, ref: any) => {
  const { checked, className, label, disableForm } = props;
  const form = useFormContext();
  const register = disableForm ? {} : form.register(props.name!);
  const watch = disableForm ? false : form.watch(props.name!);
  const val = watch || checked;

  const changeStatus = useCallback(() => {
    props?.onChange?.({
      target: {
        name: props.name!,
        value: !val,
      },
    });
    if (!disableForm) {
      // @ts-ignore
      register?.onChange?.({
        target: {
          name: props.name!,
          value: !val,
        },
      });
    }
  }, [val]);
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <UiCheckbox
        ref={ref}
        checked={!!val}
        onCheckedChange={changeStatus}
        className={cn('cursor-pointer', className)}
      />
      {!!label && <span>{label}</span>}
    </label>
  );
});

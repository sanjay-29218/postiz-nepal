'use client';

import { FC, useCallback } from 'react';
import { Switch } from '@gitroom/frontend/components/ui/switch';

// an on / off toggle, rendered as a switch
export const Slider: FC<{
  value: 'on' | 'off';
  fill?: boolean;
  onChange: (value: 'on' | 'off') => void;
}> = (props) => {
  const { value, onChange } = props;
  const change = useCallback(() => {
    onChange(value === 'on' ? 'off' : 'on');
  }, [value]);
  return <Switch checked={value === 'on'} onCheckedChange={change} />;
};

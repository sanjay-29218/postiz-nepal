import { useCallback } from 'react';
import { useVariables } from '@gitroom/react/helpers/variable.context';

declare global {
  interface Window {
    plausible?: (name: string, options?: { props?: any }) => void;
  }
}

export const useFireEvents = () => {
  const { billingEnabled } = useVariables();

  return useCallback(
    (name: string, props?: any) => {
      if (!billingEnabled) {
        return;
      }

      // the plausible script (and its queue) is added by the app layout
      window.plausible?.(name, { props });
    },
    [billingEnabled]
  );
};

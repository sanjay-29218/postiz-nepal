'use client';

import { useVariables } from '@gitroom/react/helpers/variable.context';
import { Analytics as DubAnalyticsIn } from '@dub/analytics/react';
import { getCookie } from 'react-use-cookie';

// partner referrals are tracked only for the domain of our own Dub workspace
export const DubAnalytics = () => {
  const { dub, dubReferDomain } = useVariables();
  if (!dub || !dubReferDomain) return null;
  return (
    <DubAnalyticsIn
      domainsConfig={{
        refer: dubReferDomain,
      }}
    />
  );
};

export const useDubClickId = () => {
  const { dub } = useVariables();
  if (!dub) return undefined;

  const dubCookie = getCookie('dub_partner_data', '{}');
  return JSON.parse(dubCookie)?.clickId || undefined;
};

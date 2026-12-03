'use client';
import { dynamic } from '@gitroom/frontend/components/helpers/dynamic';
import { FC } from 'react';
const Bridge = dynamic(
  () =>
    import(
      '@gitroom/frontend/components/provider-preview/bridge'
    ).then((mod) => mod.default),
  { ssr: false }
);
export const InBridge: FC<{ provider: string }> = ({ provider }) => {
  return <Bridge provider={provider} />;
};

'use client';

import { dynamic as dynamicLoad } from '@gitroom/frontend/components/helpers/dynamic';

const ChangeDirComponent = dynamicLoad(
  () =>
    import('@gitroom/frontend/components/new-layout/change.dir').then(
      (mod) => mod.ChangeDir
    ),
  {
    ssr: false,
  }
);

export const ChangeDirClient = () => {
  return <ChangeDirComponent />;
};

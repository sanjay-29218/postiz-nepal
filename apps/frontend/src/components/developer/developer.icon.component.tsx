'use client';

import { FC } from 'react';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { DeveloperComponent } from '@gitroom/frontend/components/developer/developer.component';
import { WithTooltip } from '@gitroom/frontend/components/ui/tooltip';

export const DeveloperIconComponent: FC = () => {
  const modals = useModals();
  const t = useT();

  return (
    <WithTooltip content={t('developer', 'Developer')}>
      <div
        className="hover:text-newTextColor cursor-pointer"
        onClick={() => {
          modals.openModal({
            title: t('developer', 'Developer'),
            size: '80%',
            children: <DeveloperComponent />,
          });
        }}
      >
        Developers
      </div>
    </WithTooltip>
  );
};

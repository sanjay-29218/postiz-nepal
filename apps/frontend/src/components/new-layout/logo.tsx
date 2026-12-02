'use client';

import { FC } from 'react';
import clsx from 'clsx';
import { useVariables } from '@gitroom/react/helpers/variable.context';

// The default brand mark: the first letter of the brand name, so a new
// BRAND_NAME shows up without new artwork
export const BrandMonogram: FC<{ small?: boolean }> = ({ small }) => {
  const { brandName } = useVariables();
  return (
    <div
      aria-hidden="true"
      className={clsx(
        'flex items-center justify-center shrink-0 bg-brandPrimary text-white font-[700] leading-none select-none',
        small
          ? 'w-[32px] h-[32px] rounded-[9px] text-[17px]'
          : 'w-[48px] h-[48px] rounded-[13px] text-[24px]'
      )}
    >
      {Array.from(brandName.trim())[0]?.toUpperCase()}
    </div>
  );
};

export const Logo = () => {
  const { brandName, brandLogoUrl } = useVariables();
  return (
    <div
      className="mt-[8px] w-[60px] h-[60px] min-w-[60px] min-h-[60px] flex items-center justify-center"
      role="img"
      aria-label={brandName}
      title={brandName}
    >
      {brandLogoUrl ? (
        <img
          src={brandLogoUrl}
          alt={brandName}
          className="w-full h-full object-contain"
        />
      ) : (
        <BrandMonogram />
      )}
    </div>
  );
};

'use client';

import React from 'react';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { BrandMonogram } from '@gitroom/frontend/components/new-layout/logo';

// The brand mark with its name as text, the color follows the parent
export const LogoTextComponent = () => {
  const { brandName, brandShortName, brandLogoUrl, brandLogoTextUrl } =
    useVariables();

  if (brandLogoTextUrl) {
    return (
      <img
        src={brandLogoTextUrl}
        alt={brandName}
        className="h-[33px] w-auto max-w-[200px] object-contain object-left"
      />
    );
  }

  return (
    <div
      className="flex items-center gap-[10px] min-w-0 max-w-full"
      title={brandName}
    >
      {brandLogoUrl ? (
        <img
          src={brandLogoUrl}
          alt=""
          className="w-[32px] h-[32px] shrink-0 object-contain"
        />
      ) : (
        <BrandMonogram small={true} />
      )}
      <span className="text-[20px] font-[600] leading-[1.2] truncate mobile:hidden">
        {brandName}
      </span>
      <span className="text-[20px] font-[600] leading-[1.2] truncate hidden mobile:inline">
        {brandShortName}
      </span>
    </div>
  );
};

'use client';
import { FC, ReactNode } from 'react';
import { usePathname } from '@gitroom/helpers/utils/navigation';
import clsx from 'clsx';
import { Link } from '@tanstack/react-router';

export const MenuItem: FC<{ label: string; icon: ReactNode; path: string; onClick?: () => void }> = ({
  label,
  icon,
  path,
  onClick,
}) => {
  const currentPath = usePathname();
  const isActive = currentPath.indexOf(path) === 0;

  const className = clsx(
    'group w-full minCustom:h-[54px] custom:h-[44px] py-[8px] px-[6px] minCustom:gap-[4px] custom:gap-[2px] flex flex-col font-[600] items-center justify-center rounded-[12px] hover:text-textItemFocused hover:bg-boxFocused transition-colors',
    isActive ? 'text-textItemFocused bg-boxFocused' : 'text-textItemBlur'
  );

  const inner = (
    <>
      <div className="custom:scale-90 transition-transform">{icon}</div>
      <div className="custom:text-[9px] minCustom:text-[10px] leading-[1.1] text-center">
        {label}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button onClick={onClick} title={label} className={className}>
        {inner}
      </button>
    );
  }

  // external pages (like the support server) open in a new tab
  if (path.indexOf('http') === 0) {
    return (
      <a href={path} title={label} target="_blank" className={className}>
        {inner}
      </a>
    );
  }

  return (
    <Link preload="intent" href={path} title={label} className={className}>
      {inner}
    </Link>
  );
};

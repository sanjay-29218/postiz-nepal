'use client';
import { FC, ReactNode } from 'react';
import { usePathname } from '@gitroom/helpers/utils/navigation';
import { Link } from '@tanstack/react-router';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';

export const MenuItem: FC<{
  label: string;
  icon: ReactNode;
  path: string;
  onClick?: () => void;
}> = ({ label, icon, path, onClick }) => {
  const currentPath = usePathname();
  const isActive = currentPath.indexOf(path) === 0;

  const className = cn(
    'group w-full minCustom:h-[54px] custom:h-[44px] py-[8px] px-[6px] gap-1 custom:gap-[2px] flex flex-col font-medium items-center justify-center rounded-md transition-colors',
    focusRing,
    isActive
      ? 'bg-primary-soft text-primary-text'
      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
  );

  const inner = (
    <>
      <div className="custom:scale-90 transition-transform">{icon}</div>
      <div className="text-[10px] custom:text-[9px] leading-[12px] text-center">
        {label}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={label}
        className={className}
      >
        {inner}
      </button>
    );
  }

  // external pages (like the support server) open in a new tab
  if (path.indexOf('http') === 0) {
    return (
      <a
        href={path}
        title={label}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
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

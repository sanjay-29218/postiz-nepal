'use client';

import React, { FC } from 'react';
import clsx from 'clsx';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { WithTooltip } from '@gitroom/frontend/components/ui/tooltip';

// The AGPL-3.0 attribution and the link to the source code that runs this
// instance. It is a license notice, so it is not translated.
const upstreamUrl = 'https://github.com/gitroomhq/postiz-app';
const licenseUrl = 'https://www.gnu.org/licenses/agpl-3.0.html';
const attribution = 'Based on Postiz, open source under AGPL-3.0';
const linkClassName =
  'underline underline-offset-[2px] hover:text-foreground transition-colors';

const CodeIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16" />
  </svg>
);

const ExternalLink: FC<{
  href: string;
  className?: string;
  children: React.ReactNode;
}> = ({ href, className, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={clsx(linkClassName, className)}
  >
    {children}
  </a>
);

export const BrandFooter: FC<{ compact?: boolean; className?: string }> = ({
  compact,
  className,
}) => {
  const { sourceCodeUrl } = useVariables();

  if (compact) {
    return (
      <WithTooltip content={attribution}>
        <div
          className={clsx(
            'flex flex-col items-center gap-[6px] text-center text-[10px] custom:text-[9px] leading-[1.3] text-muted-foreground',
            className
          )}
        >
          <div className="w-[24px] h-px bg-border" />
          {!!sourceCodeUrl && (
            <ExternalLink href={sourceCodeUrl}>Source code</ExternalLink>
          )}
          <span>
            Based on <ExternalLink href={upstreamUrl}>Postiz</ExternalLink>
          </span>
          <ExternalLink href={licenseUrl}>AGPL-3.0</ExternalLink>
        </div>
      </WithTooltip>
    );
  }

  return (
    <div
      className={clsx(
        'flex flex-wrap items-center gap-x-[12px] gap-y-[4px] text-[12px] leading-[1.5] text-muted-foreground',
        className
      )}
    >
      {!!sourceCodeUrl && (
        <ExternalLink
          href={sourceCodeUrl}
          className="inline-flex items-center gap-[4px]"
        >
          <CodeIcon />
          Source code
        </ExternalLink>
      )}
      <span>
        Based on <ExternalLink href={upstreamUrl}>Postiz</ExternalLink>, open
        source under <ExternalLink href={licenseUrl}>AGPL-3.0</ExternalLink>
      </span>
    </div>
  );
};

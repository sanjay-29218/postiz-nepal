import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge 2 targets Tailwind 3, the custom shadow and text sizes of
// tailwind.config.cjs are declared so they merge with the default ones
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      shadow: [{ shadow: ['menu', 'popover', 'dialog', 'previewShadow'] }],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

// the global `outline: none !important` stays, focus is a box-shadow ring
export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card';

// the surface of every floating popup (menus, selects, popovers, date picker)
export const popupSurface =
  'z-[1000] rounded-lg border border-border bg-popover text-popover-foreground shadow-popover outline-none origin-[var(--transform-origin)] transition-[opacity,transform] duration-150 motion-reduce:transition-none data-[starting-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[ending-style]:scale-[0.98]';

// text entry controls show a brand border and the focus ring when focused,
// an invalid one keeps the destructive color
export const fieldControl =
  'w-full min-w-0 rounded-md border border-input bg-card text-sm text-foreground shadow-sm transition-[color,box-shadow,border-color] placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-muted focus:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-destructive/20 aria-[invalid=true]:focus-visible:ring-destructive';

// the error line under a form field, it keeps its height when empty so the
// form doesn't jump
export const fieldError =
  'min-h-[18px] text-[13px] leading-[18px] text-destructive';

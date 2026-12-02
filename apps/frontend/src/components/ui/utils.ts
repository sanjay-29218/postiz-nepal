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

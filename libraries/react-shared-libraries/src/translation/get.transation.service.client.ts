'use client';

import i18next from './i18next';
import { createElement, FC, ReactNode, useMemo, useState } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { UseTranslationOptions } from 'react-i18next';

export function useT(ns?: string, options?: UseTranslationOptions<any>) {
  const { t } = useTranslation(ns, options);
  return t;
}

export function useTranslationSettings() {
  const [savedI18next, setSavedI18next] = useState(i18next);

  return savedI18next;
}

// The browser detector can't read the language cookie on the server, so every
// server render gets its own instance in the request language (the shared one
// is never switched, requests in different languages don't leak into each
// other). The browser keeps the shared instance.
export const TranslationProvider: FC<{
  language: string;
  children: ReactNode;
}> = ({ language, children }) => {
  const i18n = useMemo(
    () =>
      typeof window === 'undefined'
        ? i18next.cloneInstance({ lng: language, initAsync: false })
        : i18next,
    [language]
  );

  return createElement(I18nextProvider, { i18n }, children);
};

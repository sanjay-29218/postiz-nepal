'use client';

import i18next from './i18next';
import { createElement, ReactNode, useMemo, useState } from 'react';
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
// The brand name is a default variable of every translation, the texts use it
// unescaped ({{- brandName}}) because React already escapes them (it comes
// from the environment of this instance, also where a text is rendered as html).
export function TranslationProvider({
  language,
  brandName,
  children,
}: {
  language: string;
  brandName: string;
  children: ReactNode;
}) {
  const i18n = useMemo(() => {
    const defaultVariables = { brandName };
    if (typeof window === 'undefined') {
      return i18next.cloneInstance({
        lng: language,
        initAsync: false,
        interpolation: { ...i18next.options.interpolation, defaultVariables },
      });
    }
    // i18next reads its options on every t() call, the browser has one brand
    i18next.options.interpolation!.defaultVariables = defaultVariables;
    return i18next;
  }, [language, brandName]);

  return createElement(I18nextProvider, { i18n }, children);
}

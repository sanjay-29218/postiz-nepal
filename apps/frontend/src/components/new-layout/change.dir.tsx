'use client';

import useCookie from 'react-use-cookie';
import {
  cookieName,
  fallbackLng,
} from '@gitroom/react/translation/i18n.config';
import i18next from 'i18next';
import { FC, ReactNode, useEffect, useState } from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';

const rtlLanguages = ['he', 'ar'];

export const ChangeDir: FC = () => {
  const currentLanguage = i18next.resolvedLanguage || fallbackLng;
  const [language] = useCookie(cookieName, currentLanguage || fallbackLng);

  useEffect(() => {
    const dir = rtlLanguages.includes(language) ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('dir', dir);
  }, []);

  return null;
};

// Base UI popups need the direction for their side and their arrow keys, it
// follows the language, also when it changes without a reload
export const AppDirectionProvider: FC<{
  language: string;
  children: ReactNode;
}> = ({ language, children }) => {
  const [current, setCurrent] = useState(language);

  useEffect(() => {
    const onChange = (newLanguage: string) => setCurrent(newLanguage);
    i18next.on('languageChanged', onChange);
    return () => {
      i18next.off('languageChanged', onChange);
    };
  }, []);

  return (
    <DirectionProvider
      direction={rtlLanguages.includes(current) ? 'rtl' : 'ltr'}
    >
      {children}
    </DirectionProvider>
  );
};

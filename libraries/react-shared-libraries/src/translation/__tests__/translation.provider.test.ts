import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import i18next from '@gitroom/react/translation/i18next';
import {
  TranslationProvider,
  useT,
} from '@gitroom/react/translation/get.transation.service.client';

const SignIn = () => {
  const t = useT();
  return createElement('span', null, t('sign_in', 'Sign In'));
};

// streamed like the server render, so it waits for the locale to load
const render = async (language: string) => {
  const { prelude } = await prerender(
    createElement(TranslationProvider, { language }, createElement(SignIn))
  );
  return new Response(prelude).text();
};

describe('TranslationProvider', () => {
  it('renders on the server in the request language', async () => {
    const [he, en] = await Promise.all([render('he'), render('en')]);
    expect(he).toBe('<span>התחבר</span>');
    expect(en).toBe('<span>Sign In</span>');
  });

  it('falls back to english for an unknown language', async () => {
    expect(await render('xx')).toBe('<span>Sign In</span>');
  });

  it('never switches the shared instance', async () => {
    const before = i18next.language;
    await render('he');
    expect(i18next.language).toBe(before);
  });
});

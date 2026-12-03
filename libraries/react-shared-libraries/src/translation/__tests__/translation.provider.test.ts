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

const BackToBrand = () => {
  const t = useT();
  return createElement(
    'span',
    null,
    t('back_to_postiz', 'Back to {{- brandName}}')
  );
};

// streamed like the server render, so it waits for the locale to load
const render = async (
  language: string,
  brandName = 'Your Brand',
  component = SignIn
) => {
  const { prelude } = await prerender(
    createElement(
      TranslationProvider,
      { language, brandName },
      createElement(component)
    )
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

  it('puts the brand name in the texts of every language', async () => {
    const [en, de] = await Promise.all([
      render('en', 'Acme Social', BackToBrand),
      render('de', 'Acme Social', BackToBrand),
    ]);
    expect(en).toBe('<span>Back to Acme Social</span>');
    expect(de).toContain('Acme Social');
    expect(de).not.toContain('brandName');
  });

  it('keeps an ampersand of the brand name as it is', async () => {
    // React escapes it once, i18next must not escape it before
    expect(await render('en', 'A & B', BackToBrand)).toBe(
      '<span>Back to A &amp; B</span>'
    );
  });

  it('never switches the shared instance', async () => {
    const before = i18next.language;
    await render('he');
    expect(i18next.language).toBe(before);
  });
});

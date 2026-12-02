import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getBrand } from '@gitroom/helpers/configuration/brand';

const urls = [
  'SUPPORT_EMAIL',
  'DOCS_URL',
  'TERMS_URL',
  'PRIVACY_URL',
  'SOURCE_CODE_URL',
];

describe('getBrand', () => {
  const env = { ...process.env };
  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('BRAND_') || urls.includes(key)) {
        delete process.env[key];
      }
    }
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it('uses the placeholder brand when nothing is set', () => {
    expect(getBrand()).toMatchObject({
      name: 'Your Brand',
      shortName: 'Your Brand',
      faviconUrl: '/favicon.ico',
      docsUrl: '',
      sourceCodeUrl: '',
    });
  });

  it('reads the environment on every call', () => {
    process.env.BRAND_NAME = '  Acme Social  ';
    process.env.SOURCE_CODE_URL = 'https://example.com/src';
    expect(getBrand()).toMatchObject({
      name: 'Acme Social',
      shortName: 'Acme Social',
      sourceCodeUrl: 'https://example.com/src',
    });
    process.env.BRAND_SHORT_NAME = 'Acme';
    expect(getBrand().shortName).toBe('Acme');
  });

  it('treats an empty value as unset', () => {
    process.env.BRAND_NAME = ' ';
    expect(getBrand().name).toBe('Your Brand');
  });

  it('drops the trailing slash of the docs url', () => {
    process.env.DOCS_URL = 'https://docs.example.com/';
    expect(getBrand().docsUrl).toBe('https://docs.example.com');
  });
});

import { describe, expect, it } from 'vitest';
import {
  parseSearch,
  stringifySearch,
  toAppHref,
} from '@gitroom/helpers/utils/navigation';

describe('parseSearch', () => {
  it('keeps every value as the exact string', () => {
    expect(
      parseSearch('?code=001234&state=true&oauth_verifier=123&empty=')
    ).toEqual({
      code: '001234',
      state: 'true',
      oauth_verifier: '123',
      empty: '',
    });
  });

  it('decodes encoded values', () => {
    expect(parseSearch('?returnUrl=https%3A%2F%2Fa.com%2Fx%3Fy%3D1')).toEqual(
      { returnUrl: 'https://a.com/x?y=1' }
    );
  });

  it('returns an empty object without a query', () => {
    expect(parseSearch('')).toEqual({});
  });
});

describe('stringifySearch', () => {
  it('writes strings without quotes', () => {
    expect(stringifySearch({ code: '001234', state: 'true' })).toBe(
      '?code=001234&state=true'
    );
  });

  it('skips empty keys and returns nothing without params', () => {
    expect(stringifySearch({ a: undefined, b: null })).toBe('');
    expect(stringifySearch({ tab: 'plugs', a: undefined })).toBe('?tab=plugs');
  });

  it('round trips a long OAuth callback', () => {
    const search =
      '?code=0' + 'a'.repeat(2000) + '&state=login&scope=a+b&code_challenge=x';
    expect(stringifySearch(parseSearch(search))).toBe(search);
  });
});

describe('toAppHref', () => {
  const origin = 'http://localhost:4200';

  it('keeps a relative path with its query and hash', () => {
    expect(toAppHref('/launches?added=x&continue=1#top', origin)).toBe(
      '/launches?added=x&continue=1#top'
    );
  });

  it('turns a full url of the app into a path', () => {
    expect(toAppHref('http://localhost:4200/launches?added=x', origin)).toBe(
      '/launches?added=x'
    );
  });

  it('returns null for another site', () => {
    expect(
      toAppHref('https://accounts.google.com/o/oauth2/auth?x=1', origin)
    ).toBeNull();
    expect(toAppHref('http://localhost:3000/integrations', origin)).toBeNull();
  });
});

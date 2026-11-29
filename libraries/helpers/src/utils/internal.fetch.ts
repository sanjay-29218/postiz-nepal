import { getCookie } from '@tanstack/react-start/server';
import { customFetch } from '@gitroom/helpers/utils/custom.fetch.func';

export const internalFetch = async (url: string, options: RequestInit = {}) => {
  return customFetch(
    { baseUrl: process.env.BACKEND_INTERNAL_URL! },
    getCookie('auth')!,
    getCookie('showorg')!
  )(url, options);
};

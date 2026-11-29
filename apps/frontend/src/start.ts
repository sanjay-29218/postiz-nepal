import { createStart } from '@tanstack/react-start';
import { proxyMiddleware } from '@gitroom/frontend/middleware/proxy.middleware';

export const startInstance = createStart(() => ({
  requestMiddleware: [proxyMiddleware],
}));

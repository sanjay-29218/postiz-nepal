import { createFileRoute } from '@tanstack/react-router';
import { serveUpload } from '@gitroom/frontend/server/serve.upload';

export const Route = createFileRoute('/uploads/$')({
  server: {
    handlers: {
      GET: ({ request, params }) => serveUpload(request, params._splat || ''),
    },
  },
});

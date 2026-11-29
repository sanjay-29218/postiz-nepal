import { createFileRoute } from '@tanstack/react-router';

// Old upload urls, the files are served from /uploads/
export const Route = createFileRoute('/api/uploads/$')({
  server: {
    handlers: {
      GET: ({ params, request }) => {
        if (process.env.STORAGE_PROVIDER !== 'local') {
          return new Response('Not found', { status: 404 });
        }
        return new Response(null, {
          status: 308,
          headers: {
            Location: `/uploads/${(params._splat || '')
              .split('/')
              .map(encodeURIComponent)
              .join('/')}${new URL(request.url).search}`,
          },
        });
      },
    },
  },
});

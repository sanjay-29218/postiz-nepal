import { createFileRoute, getRouteApi, Navigate } from '@tanstack/react-router';

const rootRoute = getRouteApi('__root__');

// A full page load of / is redirected by the request middleware, this only
// handles client side navigations to /
export const Route = createFileRoute('/')({
  component: Index,
});

function Index() {
  const { isGeneral } = rootRoute.useLoaderData();
  return <Navigate to={isGeneral ? '/launches' : '/analytics'} replace />;
}

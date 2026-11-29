import { createFileRoute, Link } from '@tanstack/react-router';
import { Register } from '@gitroom/frontend/components/auth/register';
import { LoginWithOidc } from '@gitroom/frontend/components/auth/login.with.oidc';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';
import { getRegisterDisabled } from '@gitroom/frontend/server/app-config';

export const Route = createFileRoute('/_app/auth/')({
  head: pageTitle(
    (isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Register`
  ),
  loaderDeps: ({ search }) => ({
    provider: (search as { provider?: string }).provider || '',
  }),
  loader: ({ deps }) => getRegisterDisabled({ data: deps.provider }),
  component: Page,
});

function Page() {
  const t = useT();
  const registerDisabled = Route.useLoaderData();
  if (registerDisabled) {
    return (
      <>
        <LoginWithOidc />
        <div className="text-center">
          {t('registration_is_disabled', 'Registration is disabled')}
          <br />
          <Link className="underline hover:font-bold" to="/auth/login">
            {t('login_instead', 'Login instead')}
          </Link>
        </div>
      </>
    );
  }
  return <Register />;
}

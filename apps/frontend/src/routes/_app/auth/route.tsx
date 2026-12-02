import { createFileRoute, Outlet } from '@tanstack/react-router';
import { AttributionComponent } from '@gitroom/frontend/components/auth/attribution.component';
import { LogoTextComponent } from '@gitroom/frontend/components/ui/logo-text.component';
import { MantineWrapper } from '@gitroom/react/helpers/mantine.wrapper';
import { Toaster } from '@gitroom/react/toaster/toaster';
import { dynamic } from '@gitroom/frontend/components/helpers/dynamic';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { BrandFooter } from '@gitroom/frontend/components/layout/brand.footer.component';
const ReturnUrlComponent = dynamic(
  () => import('@gitroom/frontend/components/auth/return.url.component')
);

export const Route = createFileRoute('/_app/auth')({
  component: AuthLayout,
});

function AuthLayout() {
  const { brandName, brandDescription } = useVariables();
  return (
    <MantineWrapper>
      <Toaster />
      <div className="bg-[#0E0E0E] flex flex-1 p-[12px] gap-[12px] min-h-screen w-screen text-white">
        {/*<style>{`html, body {overflow-x: hidden;}`}</style>*/}
        <ReturnUrlComponent />
        <AttributionComponent />
        <div className="flex flex-col py-[40px] px-[20px] flex-1 lg:w-[600px] lg:flex-none rounded-[12px] text-white p-[12px] bg-[#1A1919]">
          <div className="w-full max-w-[440px] mx-auto justify-center gap-[20px] flex-1 flex flex-col text-white">
            <LogoTextComponent />
            <div className="flex">
              <Outlet />
            </div>
          </div>
          <BrandFooter className="w-full max-w-[440px] mx-auto mt-[24px] justify-center" />
        </div>
        <div className="text-[36px] flex-1 pt-[88px] hidden lg:flex flex-col items-center">
          <div className="text-center max-w-[560px]">
            <span className="text-[42px] text-brandAccent">{brandName}</span>
            <br />
            {brandDescription}
          </div>
        </div>
      </div>
    </MantineWrapper>
  );
}

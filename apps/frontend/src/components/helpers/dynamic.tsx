import { ClientOnly } from '@tanstack/react-router';
import {
  ComponentProps,
  ComponentType,
  lazy,
  ReactNode,
  Suspense,
} from 'react';

// What next/dynamic did: the component is loaded on demand, and with
// `ssr: false` it is only rendered in the browser
export const dynamic = <T extends ComponentType<any>>(
  loader: () => Promise<T | { default: T }>,
  options: { ssr?: boolean; loading?: () => ReactNode } = {}
) => {
  const Component = lazy(() =>
    loader().then((mod) => ('default' in mod ? mod : { default: mod }))
  );
  const Dynamic = (props: ComponentProps<T>) => {
    const fallback = options.loading?.() ?? null;
    const content = (
      <Suspense fallback={fallback}>
        <Component {...props} />
      </Suspense>
    );
    if (options.ssr === false) {
      return <ClientOnly fallback={fallback}>{content}</ClientOnly>;
    }
    return content;
  };
  return Dynamic;
};

import { createContext, FC, useContext } from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';

type TabsVariant = 'segmented' | 'line';

const TabsVariantContext = createContext<TabsVariant>('segmented');

export const Tabs: FC<BaseTabs.Root.Props & { variant?: TabsVariant }> = ({
  variant = 'segmented',
  className,
  ...props
}) => (
  <TabsVariantContext.Provider value={variant}>
    <BaseTabs.Root
      className={cn(
        'flex gap-2 data-[orientation=vertical]:flex-row data-[orientation=horizontal]:flex-col',
        className
      )}
      {...props}
    />
  </TabsVariantContext.Provider>
);

export const TabsList: FC<BaseTabs.List.Props> = ({
  className,
  children,
  ...props
}) => {
  const variant = useContext(TabsVariantContext);
  return (
    <BaseTabs.List
      className={cn(
        'relative',
        variant === 'segmented' &&
          'inline-flex h-9 items-center gap-1 rounded-lg bg-muted p-1',
        variant === 'line' &&
          'flex data-[orientation=vertical]:flex-col data-[orientation=vertical]:gap-1 data-[orientation=horizontal]:gap-4 data-[orientation=horizontal]:border-b data-[orientation=horizontal]:border-border',
        className
      )}
      {...props}
    >
      {children}
      {variant === 'line' && (
        <BaseTabs.Indicator className="absolute rounded-full bg-primary transition-[top,left,width,height] duration-150 motion-reduce:transition-none data-[orientation=vertical]:start-0 data-[orientation=vertical]:top-[var(--active-tab-top)] data-[orientation=vertical]:h-[var(--active-tab-height)] data-[orientation=vertical]:w-[3px] data-[orientation=horizontal]:bottom-[-1px] data-[orientation=horizontal]:left-[var(--active-tab-left)] data-[orientation=horizontal]:h-[2px] data-[orientation=horizontal]:w-[var(--active-tab-width)] mobile:hidden" />
      )}
    </BaseTabs.List>
  );
};

export const TabsTrigger: FC<BaseTabs.Tab.Props> = ({
  className,
  ...props
}) => {
  const variant = useContext(TabsVariantContext);
  return (
    <BaseTabs.Tab
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center whitespace-nowrap font-medium transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        focusRing,
        variant === 'segmented' &&
          'h-7 justify-center gap-1.5 rounded-md px-3 text-[13px] text-muted-foreground ring-offset-muted hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-sm',
        variant === 'line' &&
          'relative h-9 text-sm text-muted-foreground data-[orientation=vertical]:rounded-md data-[orientation=vertical]:px-3 data-[orientation=vertical]:hover:bg-accent data-[orientation=vertical]:hover:text-foreground data-[orientation=vertical]:data-[active]:bg-primary-soft data-[orientation=vertical]:data-[active]:text-primary-text data-[orientation=horizontal]:px-1 data-[orientation=horizontal]:hover:text-foreground data-[orientation=horizontal]:data-[active]:text-foreground',
        className
      )}
      {...props}
    />
  );
};

export const TabsContent: FC<BaseTabs.Panel.Props> = ({
  className,
  ...props
}) => (
  <BaseTabs.Panel className={cn('flex-1 outline-none', className)} {...props} />
);

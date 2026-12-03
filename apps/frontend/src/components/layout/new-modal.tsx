import { create } from 'zustand';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { useShallow } from 'zustand/react/shallow';
import React, {
  createContext,
  FC,
  memo,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Button } from '@gitroom/react/form/button';
import { EventEmitter } from 'events';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { cn } from '@gitroom/frontend/components/ui/utils';
import {
  DialogCloseButton,
  DialogFooter,
  dialogDescription,
  dialogOverlay,
  dialogPopup,
  dialogTitle,
} from '@gitroom/frontend/components/ui/dialog';

interface OpenModalInterface {
  title?: any;
  closeOnClickOutside?: boolean;
  removeLayout?: boolean;
  fullScreen?: boolean;
  top?: string | number;
  closeOnEscape?: boolean;
  withCloseButton?: boolean;
  destructive?: boolean;
  askClose?: boolean;
  onClose?: () => void;
  children: ReactNode | ((close: () => void) => ReactNode);
  classNames?: {
    modal?: string;
  };
  size?: string | number;
  maxSize?: string | number;
  height?: string | number;
  id?: string;
  // renders as an alert dialog (the decision modal of areYouSure)
  alert?: boolean;
  // false when the content opens its own popups outside the modal (like the
  // Polotno editor), full screen modals never trap the focus
  trapFocus?: boolean;
}

interface ModalManagerStoreInterface {
  closeById(id: string): void;
  openModal(params: OpenModalInterface): void;
  closeAll(): void;
}

interface State extends ModalManagerStoreInterface {
  modalManager: Array<{ id: string } & OpenModalInterface>;
}

const useModalStore = create<State>((set) => ({
  modalManager: [],
  openModal: (params) => {
    const newId = params.id || makeId(20);
    set((state) => ({
      modalManager: [
        ...state.modalManager,
        ...(!state.modalManager.some((p) => p.id === newId)
          ? [{ id: newId, ...params }]
          : []),
      ],
    }));
  },
  closeById: (id) =>
    set((state) => ({
      modalManager: state.modalManager.filter((modal) => modal.id !== id),
    })),
  closeAll: () => set({ modalManager: [] }),
}));

const CurrentModalContext = createContext({ id: '' });

interface ModalManagerInterface extends ModalManagerStoreInterface {
  closeCurrent(): void;
}

export const useModals = () => {
  const { closeAll, openModal, closeById } = useModalStore(
    useShallow((state) => ({
      openModal: state.openModal,
      closeById: state.closeById,
      closeAll: state.closeAll,
    }))
  );

  const modalContext = useContext(CurrentModalContext);

  return {
    openModal,
    closeAll,
    closeById,
    closeCurrent: () => {
      if (modalContext.id) {
        closeById(modalContext.id);
      }
    },
  } satisfies ModalManagerInterface;
};

// Base UI never closes a manager modal by itself, the store does: a single
// Escape handler closes the top modal only (not while typing in a field, like
// before), and a click on the backdrop is handled by the viewport below. Each
// modal registers how it closes (with its askClose guard) by id
const modalClosers = new Map<string, () => void>();

const isTypingTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  return (
    !!element &&
    (['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) ||
      element.isContentEditable)
  );
};

// Base UI moves the focus back in from the dialog's edge guards one frame
// later, so a quick second Tab (or a held Tab key) slipped out to the page
// behind. Tab and Shift+Tab wrap at the dialog's own first and last control
// right away instead. Popups portaled out of the dialog (menus, popovers)
// handle their own Tab, they are not inside the popup element
const tabbableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[contenteditable="true"]',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(',');

const wrapTabInside = (event: ReactKeyboardEvent<HTMLElement>) => {
  const popup = event.currentTarget;
  // a control that already used Tab (e.g. to indent in an editor) keeps it
  if (
    event.key !== 'Tab' ||
    event.defaultPrevented ||
    !popup.contains(event.target as Node)
  ) {
    return;
  }
  // skip controls hidden with css (e.g. `mobile:hidden`), where the browser
  // can tell, so focus never wraps to something that can't take it
  const tabbables = Array.from(
    popup.querySelectorAll<HTMLElement>(tabbableSelector)
  ).filter(
    (element) =>
      !element.hasAttribute('data-base-ui-focus-guard') &&
      !element.closest('[hidden],[inert],[aria-hidden="true"]') &&
      (typeof element.checkVisibility !== 'function' ||
        element.checkVisibility())
  );
  const first = tabbables[0];
  const last = tabbables[tabbables.length - 1];
  const edge = event.shiftKey ? first : last;
  if (!edge || event.target !== edge) {
    return;
  }
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
};

export const Component: FC<{
  closeModal: (id: string) => void;
  zIndex: number;
  isLast: boolean;
  modal: { id: string } & OpenModalInterface;
}> = memo(({ isLast, modal, closeModal, zIndex }) => {
  const t = useT();
  const decision = useDecisionModal();
  const closeModalFunction = useCallback(async () => {
    if (modal.askClose) {
      const open = await decision.open();
      if (!open) {
        return;
      }
    }
    modal?.onClose?.();
    closeModal(modal.id);
  }, [modal.id, closeModal]);

  const RenderComponent = useMemo(() => {
    return typeof modal.children === 'function'
      ? modal.children(closeModalFunction)
      : modal.children;
  }, [modal, closeModalFunction]);

  useEffect(() => {
    modalClosers.set(modal.id, closeModalFunction);
    return () => {
      modalClosers.delete(modal.id);
    };
  }, [modal.id, closeModalFunction]);

  // the Escape key goes on to the manager's handler, a popup open inside the
  // modal (a menu, a popover) handles its own Escape and stops it there
  const onOpenChange = useCallback(
    (open: boolean, details: BaseDialog.Root.ChangeEventDetails) => {
      if (open) {
        return;
      }
      details.cancel();
      details.allowPropagation();
    },
    []
  );

  // closeOnClickOutside, closeOnEscape and classNames are part of the
  // interface but were never applied, they are still not, so every modal
  // behaves like before
  const Parts = modal.alert ? BaseAlertDialog : BaseDialog;

  if (modal.removeLayout) {
    return (
      <Parts.Root
        open
        modal={false}
        disablePointerDismissal={true}
        onOpenChange={onOpenChange}
      >
        <Parts.Portal>
          <Parts.Backdrop style={{ zIndex }} className={dialogOverlay} />
          <Parts.Viewport
            style={{ zIndex }}
            className={cn(
              !modal.fullScreen
                ? 'pb-[50px] min-w-full min-h-full'
                : 'w-full h-full mobile:block',
              'fixed flex left-0 top-0 overflow-y-auto text-foreground',
              !isLast && '!overflow-hidden'
            )}
          >
            <div
              className={cn(
                modal.fullScreen && 'flex mobile:min-h-full',
                'relative flex-1 mobile:min-w-0'
              )}
            >
              <div
                className={cn(
                  modal.fullScreen
                    ? 'flex flex-1 mobile:min-w-0'
                    : 'absolute top-0 left-0 min-w-full min-h-full'
                )}
              >
                <Parts.Popup
                  className={cn(
                    'outline-none',
                    modal.fullScreen
                      ? 'w-full h-full flex-1 mobile:min-w-0 mobile:h-auto'
                      : 'mx-auto py-[48px] mobile:max-w-[100vw] mobile:py-[16px]'
                  )}
                  {...(modal.size && { style: { width: modal.size } })}
                >
                  {typeof modal.children === 'function'
                    ? modal.children(closeModalFunction)
                    : modal.children}
                </Parts.Popup>
              </div>
            </div>
          </Parts.Viewport>
        </Parts.Portal>
      </Parts.Root>
    );
  }

  const withCloseButton =
    typeof modal.withCloseButton === 'undefined' || modal.withCloseButton;

  // full screen modals and the ones opening their own popups outside the
  // modal (the Polotno editor) never trap the focus
  const trapsFocus = !modal.fullScreen && modal.trapFocus !== false;

  return (
    <CurrentModalContext.Provider value={{ id: modal.id }}>
      <Parts.Root
        open
        modal={trapsFocus ? 'trap-focus' : false}
        disablePointerDismissal={true}
        onOpenChange={onOpenChange}
      >
        <Parts.Portal>
          <Parts.Backdrop style={{ zIndex }} className={dialogOverlay} />
          <Parts.Viewport
            onClick={closeModalFunction}
            style={{ zIndex }}
            className={cn(
              'fixed flex left-0 top-0 min-w-full min-h-full overflow-y-auto text-foreground',
              !modal.fullScreen && 'pb-[50px]'
            )}
          >
            <div className="relative flex-1">
              <div
                style={
                  modal.top
                    ? { paddingTop: modal.top, paddingBottom: modal.top }
                    : {}
                }
                className={cn(
                  'absolute min-w-full mobile:w-full',
                  !modal.fullScreen
                    ? modal.top
                      ? ''
                      : 'min-h-full pt-[100px] pb-[100px] mobile:pt-[24px] mobile:pb-[24px] mobile:px-[8px]'
                    : 'h-screen mobile:h-dvh',
                  modal.size && modal.height
                    ? 'flex justify-center items-center'
                    : 'top-0 left-0'
                )}
              >
                <Parts.Popup
                  className={cn(
                    dialogPopup,
                    'mx-auto w-fit mobile:!max-w-full',
                    modal.alert && 'max-w-[420px]',
                    modal.destructive && 'border-destructive',
                    modal.size
                      ? ''
                      : modal.alert
                      ? 'min-w-[360px] mobile:min-w-0 mobile:w-full'
                      : 'min-w-[600px] mobile:min-w-0 mobile:w-full',
                    modal.fullScreen && 'h-full'
                  )}
                  {...((!!modal.size || !!modal.height || !!modal.maxSize) && {
                    style: {
                      ...(modal.size ? { width: modal.size } : {}),
                      ...(modal.height ? { height: modal.height } : {}),
                      ...(modal.maxSize ? { maxWidth: modal.maxSize } : {}),
                    },
                  })}
                  onClick={(e) => e.stopPropagation()}
                  {...(trapsFocus && { onKeyDown: wrapTabInside })}
                >
                  {(!!modal.title || withCloseButton) && (
                    <div className="flex items-center">
                      <Parts.Title
                        className={cn(
                          dialogTitle,
                          'flex-1',
                          withCloseButton && 'pe-8'
                        )}
                      >
                        {modal.title}
                      </Parts.Title>
                      {withCloseButton && (
                        <DialogCloseButton
                          aria-label={t('close', 'Close')}
                          onClick={closeModalFunction}
                        />
                      )}
                    </div>
                  )}
                  <div
                    className={cn(
                      'whitespace-pre-line',
                      !!modal.height && !!modal.size && 'flex flex-1 flex-col'
                    )}
                  >
                    {RenderComponent}
                  </div>
                </Parts.Popup>
              </div>
            </div>
          </Parts.Viewport>
        </Parts.Portal>
      </Parts.Root>
    </CurrentModalContext.Provider>
  );
});

export const ModalManagerInner: FC = () => {
  const { closeModal, modalManager } = useModalStore(
    useShallow((state) => ({
      closeModal: state.closeById,
      modalManager: state.modalManager,
    }))
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        isTypingTarget(event.target)
      ) {
        return;
      }
      const top = useModalStore.getState().modalManager.slice(-1)[0];
      if (top) {
        modalClosers.get(top.id)?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (modalManager.length > 0) {
      document.querySelector('body')?.classList.add('overflow-hidden');
      Array.from(document.querySelectorAll('.blurMe') || []).map((p) =>
        p.classList.add('blur-xs', 'pointer-events-none')
      );
    } else {
      document.querySelector('body')?.classList.remove('overflow-hidden');
      Array.from(document.querySelectorAll('.blurMe') || []).map((p) =>
        p.classList.remove('blur-xs', 'pointer-events-none')
      );
    }
  }, [modalManager]);

  if (modalManager.length === 0) {
    return null;
  }

  return (
    <>
      <style>{`body, html { overflow: hidden !important; }`}</style>
      {modalManager.map((modal, index) => (
        <Component
          isLast={modalManager.length - 1 === index}
          key={modal.id}
          modal={modal}
          zIndex={200 + index}
          closeModal={closeModal}
        />
      ))}
    </>
  );
};
export const ModalManager: FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <div>
      <ModalManagerEmitter />
      <ModalManagerInner />
      <div className="transition-all w-full">{children}</div>
    </div>
  );
};

const emitter = new EventEmitter();
export const showModalEmitter = (params: ModalManagerInterface) => {
  emitter.emit('show', params);
};

export const ModalManagerEmitter: FC = () => {
  const { showModal } = useModalStore(
    useShallow((state) => ({
      showModal: state.openModal,
    }))
  );

  useEffect(() => {
    emitter.on('show', (params: OpenModalInterface) => {
      showModal(params);
    });

    return () => {
      emitter.removeAllListeners('show');
    };
  }, []);
  return null;
};

export const DecisionModal: FC<{
  description: string;
  approveLabel: string;
  cancelLabel: string;
  onlyApprove: boolean;
  destructive?: boolean;
  resolution: (value: boolean) => void;
}> = ({
  description,
  cancelLabel,
  approveLabel,
  resolution,
  onlyApprove,
  destructive,
}) => {
  const { closeCurrent } = useModals();
  return (
    <div className="flex flex-col gap-4">
      <div className={cn(dialogDescription, 'max-w-[600px]')}>
        {description}
      </div>
      <DialogFooter>
        {!onlyApprove && (
          <Button
            variant="outline"
            onClick={() => {
              resolution(false);
              closeCurrent();
            }}
          >
            {cancelLabel}
          </Button>
        )}
        <Button
          variant={destructive ? 'destructive' : 'default'}
          onClick={() => {
            resolution(true);
            closeCurrent();
          }}
        >
          {approveLabel}
        </Button>
      </DialogFooter>
    </div>
  );
};

export const decisionModalEmitter = new EventEmitter();

// resolves true or false for the two buttons, and undefined when the question
// is dismissed (Escape or the X) without an answer
export const askDecision = ({
  title = 'Are you sure?',
  description = 'Are you sure you want to close this modal?' as any,
  approveLabel = 'Yes',
  cancelLabel = 'No',
  destructive = false,
} = {}): Promise<boolean | undefined> => {
  return new Promise<boolean | undefined>((newRes) => {
    decisionModalEmitter.emit('open', {
      title,
      description,
      approveLabel,
      cancelLabel,
      destructive,
      newRes,
      dismissed: () => newRes(undefined),
    });
  });
};

// a dismissed question counts as a "No"
export const areYouSure = (
  params: Parameters<typeof askDecision>[0] = {}
): Promise<boolean> => {
  return askDecision(params).then((value) => !!value);
};

export const DecisionEverywhere: FC = () => {
  const decision = useDecisionModal();
  useEffect(() => {
    decisionModalEmitter.on('open', decision.open);
    return () => {
      decisionModalEmitter.off('open', decision.open);
    };
  }, []);
  return null;
};

export const useDecisionModal = () => {
  const modals = useModals();
  const open = useCallback(
    ({
      title = 'Are you sure?',
      description = 'Are you sure you want to close this modal?' as any,
      onlyApprove = false,
      approveLabel = 'Yes',
      cancelLabel = 'No',
      destructive = false,
      newRes = undefined as any,
      dismissed = undefined as undefined | (() => void),
    } = {}) => {
      return new Promise<boolean>((res) => {
        modals.openModal({
          title,
          alert: true,
          askClose: false,
          destructive,
          // dismissed with Escape or the X, the promise still settles
          onClose: () => (dismissed ? dismissed() : res(false)),
          children: (
            <DecisionModal
              onlyApprove={onlyApprove}
              destructive={destructive}
              resolution={(value) => (newRes ? newRes(value) : res(value))}
              description={description}
              approveLabel={approveLabel}
              cancelLabel={cancelLabel}
            />
          ),
        });
      });
    },
    [modals]
  );

  return { open };
};

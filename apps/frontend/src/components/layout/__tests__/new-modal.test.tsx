// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { FC } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  areYouSure,
  askDecision,
  DecisionEverywhere,
  ModalManager,
  useModals,
} from '@gitroom/frontend/components/layout/new-modal';

let modals: ReturnType<typeof useModals>;
const Capture: FC = () => {
  modals = useModals();
  return null;
};

const CloseMe: FC = () => {
  const { closeCurrent } = useModals();
  return <button onClick={closeCurrent}>close me</button>;
};

const renderManager = () =>
  render(
    <ModalManager>
      <DecisionEverywhere />
      <Capture />
    </ModalManager>
  );

const open = (params: Parameters<typeof modals.openModal>[0]) =>
  act(() => modals.openModal(params));

const escape = (target: Element | Document = document.body) =>
  act(() => {
    fireEvent.keyDown(target, { key: 'Escape' });
  });

const popups = () => document.querySelectorAll('[role="dialog"]');

afterEach(() => {
  act(() => modals?.closeAll());
  cleanup();
});

describe('ModalManager', () => {
  it('renders the title, the content and a labelled close button', () => {
    renderManager();
    open({ title: 'Settings', children: <div>content</div> });
    expect(screen.getByRole('dialog').textContent).toContain('content');
    expect(screen.getByText('Settings').tagName).toBe('H2');
    fireEvent.click(screen.getByLabelText('Close'));
    expect(popups().length).toBe(0);
  });

  it('does not stack the same id twice', () => {
    renderManager();
    open({ id: 'same', children: <div>one</div> });
    open({ id: 'same', children: <div>one</div> });
    expect(popups().length).toBe(1);
  });

  it('closes only the top modal on Escape and unlocks the page after the last one', async () => {
    renderManager();
    open({ title: 'First', children: <div>first</div> });
    open({ title: 'Second', children: <div>second</div> });
    expect(popups().length).toBe(2);
    expect(document.body.classList.contains('overflow-hidden')).toBe(true);

    escape();
    expect(popups().length).toBe(1);
    expect(screen.getByText('first')).toBeTruthy();

    escape();
    expect(popups().length).toBe(0);
    await waitFor(() =>
      expect(document.body.classList.contains('overflow-hidden')).toBe(false)
    );
  });

  it('keeps the modal open on Escape while typing in a field', () => {
    renderManager();
    open({ children: <input aria-label="field" /> });
    escape(screen.getByLabelText('field'));
    expect(popups().length).toBe(1);
  });

  it('asks before closing an askClose modal and stays open on No', async () => {
    renderManager();
    open({ askClose: true, children: <div>unsaved post</div> });
    escape();
    const decision = await screen.findByRole('alertdialog');
    expect(decision.textContent).toContain('Are you sure?');
    fireEvent.click(screen.getByText('No'));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByText('unsaved post')).toBeTruthy();

    escape();
    fireEvent.click(await screen.findByText('Yes'));
    await waitFor(() => expect(screen.queryByText('unsaved post')).toBeNull());
  });

  it('resolves areYouSure with false when it is dismissed', async () => {
    renderManager();
    let answer: Promise<boolean>;
    act(() => {
      answer = areYouSure();
    });
    await screen.findByRole('alertdialog');
    escape();
    await expect(answer!).resolves.toBe(false);
  });

  it('tells a dismissed askDecision apart from No', async () => {
    renderManager();
    let dismissedAnswer: Promise<boolean | undefined>;
    act(() => {
      dismissedAnswer = askDecision({ cancelLabel: 'No, original URLs' });
    });
    await screen.findByRole('alertdialog');
    escape();
    await expect(dismissedAnswer!).resolves.toBeUndefined();

    let noAnswer: Promise<boolean | undefined>;
    act(() => {
      noAnswer = askDecision({ cancelLabel: 'No, original URLs' });
    });
    fireEvent.click(await screen.findByText('No, original URLs'));
    await expect(noAnswer!).resolves.toBe(false);
  });

  it('resolves areYouSure with true on approve, with a destructive confirm', async () => {
    renderManager();
    let answer: Promise<boolean>;
    act(() => {
      answer = areYouSure({ approveLabel: 'Delete', destructive: true });
    });
    const confirm = await screen.findByText('Delete');
    expect(confirm.closest('button')?.className).toContain('bg-destructive');
    fireEvent.click(confirm);
    await expect(answer!).resolves.toBe(true);
  });

  it('closes its own modal with closeCurrent, not the top one', () => {
    renderManager();
    open({ title: 'Bottom', children: <CloseMe /> });
    open({ title: 'Top', children: <div>top</div> });
    fireEvent.click(screen.getByText('close me'));
    expect(popups().length).toBe(1);
    expect(screen.getByText('top')).toBeTruthy();
  });

  it('still closes on a backdrop click with closeOnClickOutside false, like before', () => {
    renderManager();
    open({ closeOnClickOutside: false, children: <div>inside</div> });
    fireEvent.click(screen.getByText('inside'));
    expect(popups().length).toBe(1);
    const viewport = screen
      .getByRole('dialog')
      .closest('[data-base-ui-inert], .overflow-y-auto') as HTMLElement;
    fireEvent.click(viewport);
    expect(popups().length).toBe(0);
  });

  it('returns the focus to the element that opened the modal', async () => {
    const Opener: FC = () => {
      const { openModal } = useModals();
      return (
        <button
          onClick={() =>
            openModal({
              title: 'Focus',
              children: <input aria-label="inside" />,
            })
          }
        >
          open
        </button>
      );
    };
    render(
      <ModalManager>
        <DecisionEverywhere />
        <Capture />
        <Opener />
      </ModalManager>
    );
    const opener = screen.getByText('open');
    opener.focus();
    fireEvent.click(opener);
    await waitFor(() =>
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(
        true
      )
    );
    fireEvent.click(screen.getByLabelText('Close'));
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('closes only the confirm on Escape over a focus-trapping modal', async () => {
    renderManager();
    open({ title: 'Settings', children: <div>settings</div> });
    act(() => {
      areYouSure();
    });
    await screen.findByRole('alertdialog');
    escape();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByText('settings')).toBeTruthy();
    expect(popups().length).toBe(1);
  });

  it('still opens a modal that does not trap the focus', () => {
    renderManager();
    open({ trapFocus: false, size: '80%', children: <div>design</div> });
    expect(screen.getByRole('dialog').textContent).toContain('design');
    escape();
    expect(popups().length).toBe(0);
  });

  it('closes only the child on Escape over an askClose parent', async () => {
    renderManager();
    open({
      removeLayout: true,
      fullScreen: true,
      askClose: true,
      children: <div>editor</div>,
    });
    open({ title: 'Media Library', children: <div>media</div> });
    escape();
    expect(screen.queryByText('media')).toBeNull();
    expect(screen.getByText('editor')).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks before closing a full screen askClose modal on Escape, like before', async () => {
    renderManager();
    open({
      removeLayout: true,
      fullScreen: true,
      askClose: true,
      children: <button>Post Preview</button>,
    });
    screen.getByText('Post Preview').focus();
    escape(screen.getByText('Post Preview'));
    const decision = await screen.findByRole('alertdialog');
    expect(decision.textContent).toContain(
      'Are you sure you want to close this modal?'
    );
  });

  it('keeps the focus inside a regular modal when tabbing past its end', async () => {
    renderManager();
    open({
      title: 'Add Member',
      children: (
        <>
          <input aria-label="email" />
          <button>send</button>
        </>
      ),
    });
    const dialog = screen.getByRole('dialog');
    const guards = document.querySelectorAll('[data-base-ui-focus-guard]');
    const after = Array.from(guards).find(
      (guard) =>
        dialog.compareDocumentPosition(guard) & Node.DOCUMENT_POSITION_FOLLOWING
    ) as HTMLElement;
    expect(after).toBeTruthy();
    act(() => {
      after.focus();
    });
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true)
    );
  });

  it('wraps Tab and Shift+Tab at the edges of a regular modal right away', () => {
    renderManager();
    open({
      title: 'Add Member',
      children: (
        <>
          <input aria-label="email" />
          <button>send</button>
        </>
      ),
    });
    const close = screen.getByLabelText('Close');
    const send = screen.getByText('send');
    // no frame passes between the key and the check, like a held Tab key
    send.focus();
    fireEvent.keyDown(send, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(send);
  });

  it('does not wrap Tab in a full screen modal', () => {
    renderManager();
    open({
      removeLayout: true,
      fullScreen: true,
      children: <button>last</button>,
    });
    const last = screen.getByText('last');
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(last);
  });

  it('applies the size, the destructive border and hides the X', () => {
    renderManager();
    open({
      size: 500,
      destructive: true,
      withCloseButton: false,
      children: <div>sized</div>,
    });
    const popup = screen.getByRole('dialog');
    expect(popup.style.width).toBe('500px');
    expect(popup.className).toContain('border-destructive');
    expect(screen.queryByLabelText('Close')).toBeNull();
  });

  it('renders removeLayout modals without the card chrome', () => {
    renderManager();
    open({ removeLayout: true, children: <div>bare</div> });
    const popup = screen.getByRole('dialog');
    expect(popup.className).not.toContain('rounded-xl');
    expect(popup.textContent).toBe('bare');
  });
});

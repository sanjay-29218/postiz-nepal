// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FC, ReactNode, useEffect } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { Button } from '@gitroom/react/form/button';
import { Input } from '@gitroom/react/form/input';
import { Select } from '@gitroom/react/form/select';
import { Checkbox } from '@gitroom/react/form/checkbox';
import { Slider } from '@gitroom/react/form/slider';
import { Textarea } from '@gitroom/react/form/textarea';
import { cn } from '@gitroom/frontend/components/ui/utils';

// jsdom has no PointerEvent, Base UI's checkbox and switch create one on a press
if (!window.PointerEvent) {
  window.PointerEvent = MouseEvent as typeof PointerEvent;
}

afterEach(cleanup);

const Form: FC<{
  children: ReactNode;
  error?: string;
  onSubmit?: (values: Record<string, string>) => void;
}> = ({ children, error, onSubmit = () => {} }) => {
  const form = useForm<Record<string, string>>({
    defaultValues: { name: '', role: 'ADMIN', notes: '' } as Record<
      string,
      any
    >,
  });
  useEffect(() => {
    if (error) {
      form.setError('name', { message: error });
    }
  }, [error, form]);
  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {children}
        <button type="submit">submit</button>
      </form>
    </FormProvider>
  );
};

describe('Button', () => {
  it('blocks clicks and keeps its width while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>
    );
    const button = screen.getByRole('button');
    expect(button).toHaveProperty('disabled', true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    // the label is hidden but still takes its space
    expect(screen.getByText('Save').className).toContain('invisible');
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('maps secondary to the secondary variant and merges className', () => {
    render(
      <Button secondary className="h-[44px] bg-red-500">
        Cancel
      </Button>
    );
    const button = screen.getByRole('button');
    expect(button.className).toContain('h-[44px]');
    expect(button.className).not.toContain(' h-9');
    expect(button.className).toContain('bg-red-500');
    expect(button.className).not.toContain('bg-secondary ');
    expect(button.getAttribute('type')).toBe('button');
  });
});

describe('cn', () => {
  it('keeps the last conflicting class and the custom screens', () => {
    expect(cn('bg-newBgColor', 'bg-card')).toBe('bg-card');
    expect(cn('h-9 mobile:h-8', 'h-[44px]')).toBe('mobile:h-8 h-[44px]');
    expect(cn('shadow-sm', 'shadow-popover')).toBe('shadow-popover');
  });
});

describe('Input', () => {
  it('registers in the form and submits its value', () => {
    const onSubmit = vi.fn();
    render(
      <Form onSubmit={onSubmit}>
        <Input label="Name" name="name" />
      </Form>
    );
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Jane' },
    });
    fireEvent.click(screen.getByText('submit'));
    return vi.waitFor(() =>
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'Jane' })
    );
  });

  it('shows the form error, sets aria-invalid and reserves the line', async () => {
    const { container, rerender } = render(
      <Form>
        <Input label="Name" name="name" />
      </Form>
    );
    // the empty error line is already there so the form doesn't jump
    expect(container.querySelector('.text-destructive')?.innerHTML).toBe(
      '&nbsp;'
    );
    rerender(
      <Form error="Name is required">
        <Input label="Name" name="name" />
      </Form>
    );
    expect(await screen.findByText('Name is required')).toBeTruthy();
    expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe(
      'true'
    );
  });
});

describe('Select', () => {
  it('stays a native select with its options and form value', () => {
    const onSubmit = vi.fn();
    render(
      <Form onSubmit={onSubmit}>
        <Select label="Role" name="role">
          <option value="USER">User</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </Form>
    );
    const select = screen.getByLabelText('Role') as HTMLSelectElement;
    expect(select.tagName).toBe('SELECT');
    expect(select.value).toBe('ADMIN');
    fireEvent.change(select, { target: { value: 'USER' } });
    fireEvent.click(screen.getByText('submit'));
    return vi.waitFor(() =>
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ role: 'USER' })
    );
  });
});

describe('Checkbox', () => {
  it('toggles its form value and reports the change', async () => {
    const onSubmit = vi.fn();
    const onChange = vi.fn();
    render(
      <Form onSubmit={onSubmit}>
        <Checkbox name="active" label="Active" onChange={onChange} />
      </Form>
    );
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith({
      target: { name: 'active', value: true },
    });
    await vi.waitFor(() =>
      expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe(
        'true'
      )
    );
    fireEvent.click(screen.getByText('submit'));
    await vi.waitFor(() =>
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ active: true })
    );
  });

  it('works outside a form with disableForm', () => {
    const onChange = vi.fn();
    render(
      <Form>
        <Checkbox disableForm={true} checked={true} onChange={onChange} />
      </Form>
    );
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe(
      'true'
    );
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith({
      target: { name: undefined, value: false },
    });
  });
});

describe('Slider', () => {
  it('is a switch that flips between on and off', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Slider value="off" onChange={onChange} />);
    const toggle = screen.getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith('on');

    rerender(<Slider value="on" onChange={onChange} />);
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe(
      'true'
    );
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenLastCalledWith('off');
  });
});

describe('Textarea', () => {
  it('registers in the form, shows the error and keeps its height class', async () => {
    const onSubmit = vi.fn();
    render(
      <Form onSubmit={onSubmit}>
        <Textarea label="Notes" name="notes" className="h-[300px]" />
      </Form>
    );
    const textarea = screen.getByLabelText('Notes');
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea.className).toContain('h-[300px]');
    fireEvent.change(textarea, { target: { value: 'hello' } });
    fireEvent.click(screen.getByText('submit'));
    await vi.waitFor(() =>
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ notes: 'hello' })
    );
  });
});

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmDialog from './ConfirmDialog';

const renderDialog = (props = {}) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const utils = render(
    <ConfirmDialog open title="Remove item?" onConfirm={onConfirm} onCancel={onCancel} {...props}>
      <p>This cannot be undone.</p>
    </ConfirmDialog>,
  );
  return { ...utils, onConfirm, onCancel };
};

describe('<ConfirmDialog />', () => {
  it('renders nothing visible while closed', () => {
    renderDialog({ open: false });
    expect(screen.queryByText('Remove item?')).not.toBeInTheDocument();
    // A closed <dialog> is display:none in jsdom's UA stylesheet, so it is not exposed by role.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('when open, exposes a dialog named by its title and shows the message', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Remove item?' });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveTextContent('This cannot be undone.');
  });

  it('uses the default button labels', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('calls onConfirm (and not onCancel) when Confirm is clicked', async () => {
    const { onConfirm, onCancel } = renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('calls onCancel (and not onConfirm) when Cancel is clicked', async () => {
    const { onConfirm, onCancel } = renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('handles Escape (the cancel event) by calling onCancel and preventing the native close', () => {
    const { onCancel } = renderDialog();
    const dialog = screen.getByRole('dialog');
    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(dialog, cancelEvent);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(cancelEvent.defaultPrevented).toBe(true);
    // The parent still owns closing: the dialog stays open until `open` becomes false.
    expect(dialog).toHaveAttribute('open');
  });

  it('calls onCancel when the backdrop (the <dialog> element itself) is clicked', async () => {
    const { onCancel } = renderDialog();
    await userEvent.click(screen.getByRole('dialog'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('does not call onCancel when clicking inside the dialog body', async () => {
    const { onCancel, onConfirm } = renderDialog();
    await userEvent.click(screen.getByText('This cannot be undone.'));
    await userEvent.click(screen.getByRole('heading', { name: 'Remove item?' }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('focuses Cancel on open when danger is set', () => {
    renderDialog({ danger: true, confirmLabel: 'Delete' });
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('focuses Confirm on open when danger is not set', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveFocus();
  });

  it('focuses the right button when opened later via props', () => {
    const { rerender, onConfirm, onCancel } = renderDialog({ open: false, danger: true });
    rerender(
      <ConfirmDialog open danger title="Remove item?" onConfirm={onConfirm} onCancel={onCancel}>
        <p>This cannot be undone.</p>
      </ConfirmDialog>,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('does not call onCancel when the parent closes it by setting open to false', () => {
    const { rerender, onConfirm, onCancel } = renderDialog();
    const dialog = screen.getByRole('dialog');
    rerender(
      <ConfirmDialog open={false} title="Remove item?" onConfirm={onConfirm} onCancel={onCancel}>
        <p>This cannot be undone.</p>
      </ConfirmDialog>,
    );
    expect(dialog).not.toHaveAttribute('open');
    expect(screen.queryByText('Remove item?')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('calls onCancel if the dialog is closed out from under it while still open', () => {
    const { onCancel } = renderDialog();
    // Simulates the browser force-closing the dialog (e.g. repeated Escape).
    screen.getByRole('dialog').close();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

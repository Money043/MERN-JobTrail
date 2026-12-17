import { useEffect, useId, useRef } from 'react';

/**
 * A modal "are you sure?" dialog built on the native <dialog> element, which
 * gives us the focus trap, Escape handling and backdrop for free.
 *
 * Controlled: the parent decides when it is open. Every way of backing out
 * (Cancel, Escape, clicking the backdrop) calls onCancel; the parent closes it
 * by setting open to false.
 */
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      dialog.showModal();
      // For destructive actions, start on Cancel so a reflexive Enter is harmless.
      (danger ? cancelRef : confirmRef).current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, danger]);

  const handleCancel = (event) => {
    // Escape: let the parent close it, so `open` stays the single source of truth.
    event.preventDefault();
    onCancel();
  };

  const handleClose = () => {
    // The browser can still force-close it (e.g. Escape pressed repeatedly);
    // tell the parent so it does not think the dialog is still open.
    if (open) onCancel();
  };

  const handleClick = (event) => {
    // The dialog box has no padding of its own, so a click whose target is the
    // <dialog> itself landed on the backdrop.
    if (event.target === event.currentTarget) onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={handleCancel}
      onClose={handleClose}
      onClick={handleClick}
    >
      {open && (
        <div className="dialog__body">
          <h2 id={titleId} className="dialog__title">
            {title}
          </h2>
          <div id={messageId} className="dialog__message">
            {children}
          </div>
          <div className="dialog__actions">
            <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
              {cancelLabel}
            </button>
            <button
              ref={confirmRef}
              type="button"
              className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

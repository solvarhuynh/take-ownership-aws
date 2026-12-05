import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
  children: ReactNode;
  onClose: () => void;
  labelledBy?: string;
  label?: string;
  busy?: boolean;
  wide?: boolean;
  compact?: boolean;
  testId?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

// Native dialogs keep focus inside the overlay and restore it to the trigger on close.
export function Modal({ children, onClose, labelledBy, label, busy = false, wide, compact, testId, initialFocusRef }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPointer = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    initialFocusRef?.current?.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [initialFocusRef]);

  return createPortal(
    <dialog
      ref={dialogRef}
      className={`modal-dialog${wide ? ' modal-dialog-wide' : ''}${compact ? ' modal-dialog-compact' : ''}`}
      aria-labelledby={labelledBy}
      aria-label={label}
      aria-busy={busy}
      data-testid={testId}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, a[href], [tabindex]'
        )).filter((element) => !element.matches(':disabled') && element.tabIndex >= 0 && element.getClientRects().length > 0);
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (first && last && ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last))) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onPointerDown={(event) => {
        backdropPointer.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (backdropPointer.current && event.target === event.currentTarget && !busy) onClose();
      }}
    >
      {children}
    </dialog>,
    document.body
  );
}

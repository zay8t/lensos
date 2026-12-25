"use client";

import { useEffect, useRef, type ReactNode } from "react";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  className?: string;
}

/** Native top-layer modal dialog with built-in inertness, keyboard focus, and Escape handling. */
export function Modal({ open, onClose, labelledBy, children, className = "" }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-modal-focus]")?.focus();
    return () => {
      dialog.close();
      if (
        !document.querySelector("dialog[open]") &&
        previous?.isConnected &&
        previous.getClientRects().length
      ) {
        previous.focus();
      }
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-lensos-modal
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          ) {
            closeRef.current();
          }
        }
      }}
      className={`m-auto max-h-[92dvh] border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50 ${className}`}
    >
      {children}
    </dialog>
  );
}

export default Modal;

import {useEffect, useRef, type ReactNode} from 'react';

/** Native top-layer dialog: the browser owns inertness, keyboard focus and Escape. */
export default function NativeModal({open,onClose,labelledBy,children,className=''}:{open:boolean;onClose:()=>void;labelledBy:string;children:ReactNode;className?:string}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(()=>{
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-modal-focus]')?.focus();
    return ()=>{
      dialog.close();
      // A nested modal may have opened during this transition. Do not steal its focus.
      if (!document.querySelector('dialog[open]') && previous?.isConnected && previous.getClientRects().length) previous.focus();
    };
  },[open]);
  return <dialog ref={ref} data-native-modal aria-labelledby={labelledBy} onCancel={(event)=>{event.preventDefault();close.current();}} onClick={(event)=>{if(event.target===event.currentTarget){const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)close.current();}}} className={`m-auto max-h-[92dvh] border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50 ${className}`}><style>{'dialog[data-native-modal]:modal{overscroll-behavior:contain}dialog[data-native-modal]::backdrop{overflow:hidden;overscroll-behavior:contain}'}</style>{children}</dialog>;
}

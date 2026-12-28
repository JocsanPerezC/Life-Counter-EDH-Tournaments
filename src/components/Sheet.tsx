import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { RotateCw, X } from 'lucide-react';
import { useTexts } from '@/i18n';
import { useKeyboard } from '@/lib/useKeyboard';

/** Hoja a pantalla completa. Con `rotation` mira a quien la abrió y tiene un botón para girarla. */
export function Sheet({
  title,
  subtitle,
  rotation,
  footer,
  children,
  onClose,
}: {
  title: string;
  subtitle?: string;
  rotation?: number;
  footer?: ReactNode;
  children: ReactNode;
  onClose: () => void;
}) {
  const t = useTexts();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [turned, setTurned] = useState(rotation ?? 0);
  // El teclado siempre sale abajo de la pantalla: mientras se escribe, la hoja mira hacia él.
  const typing = useKeyboard();
  const angle = typing ? 0 : turned;
  useEffect(() => {
    // Al enderezarse cambia el acomodo: lo que se escribe tiene que seguir a la vista.
    if (typing) void document.activeElement?.closest('.field')?.scrollIntoView();
  }, [typing]);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        className={`sheet__face${angle % 180 ? ' is-sideways' : ''}`}
        style={{ rotate: `${angle}deg` }}
      >
        <header className="sheet__header">
          <div>
            <h2 id={id}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {rotation !== undefined && !typing && (
            <button
              type="button"
              className="round-button"
              aria-label={t.rotate}
              onClick={() => setTurned((value) => (value + 90) % 360)}
            >
              <RotateCw aria-hidden="true" />
            </button>
          )}
          <button type="button" className="round-button" aria-label={t.close} onClick={onClose}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
        {footer && !(typing && rotation !== undefined) && (
          <footer className="sheet__footer">{footer}</footer>
        )}
      </div>
    </dialog>
  );
}

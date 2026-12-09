'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleAlert, CircleCheck, CircleX, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

/* One follow-up the message offers, such as signing in; pressing it also closes the toast. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastProps {
  message: string;
  type?: ToastType;
  duration?: number;
  action?: ToastAction;
  onClose: () => void;
}

export default function Toast({ message, type = 'info', duration = 3000, action, onClose }: ToastProps) {
  const t = useTranslations('common');
  const [isExiting, setIsExiting] = useState(false);

  /*
    A toast that offers an action stays until it is used or closed. On a timer it
    was gone before a keyboard or screen-reader user could reach the button.
  */
  useEffect(() => {
    if (action) return;
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(onClose, 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose, action]);

  /*
    One inverse plate for every type, with the type carried by the icon's shape.
    The state colours are emphasis, not grounds: a yellow plate under a light label
    did not read, and the plate had no token behind it to follow the theme.
  */
  const Icon = { success: CircleCheck, error: CircleX, warning: CircleAlert, info: Info }[type];

  return (
    <div
      className={`
        fixed bottom-20 left-1/2 transform -translate-x-1/2 z-50
        bg-surface-inverse text-ink-inverse
        px-6 py-4 rounded-(--radius-card) shadow-(--shadow-panel)
        flex items-center gap-3 min-w-[300px] max-w-[90vw]
        transition-all duration-300
        ${isExiting ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'}
      `}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <p className="text-sm font-medium">{message}</p>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onClose();
          }}
          className="ml-auto shrink-0 min-h-11 text-sm font-semibold underline underline-offset-4"
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        aria-label={t('dismiss')}
        onClick={() => {
          setIsExiting(true);
          setTimeout(onClose, 300);
        }}
        className={`${action ? '' : 'ml-auto '}flex h-11 w-11 shrink-0 items-center justify-center rounded-(--radius-pill) opacity-80 transition-opacity hover:opacity-100 active:opacity-100`}
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

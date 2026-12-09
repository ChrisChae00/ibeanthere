'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, FloatingInput, Modal } from '@/shared/ui';
import type { DownvoteReason } from '@/types/api';

const REASONS: DownvoteReason[] = ['low_effort', 'inaccurate', 'off_topic', 'other'];

interface DownvoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reason: DownvoteReason, comment?: string) => void;
  onReport?: () => void;
  isSubmitting?: boolean;
}

export default function DownvoteModal({ isOpen, onClose, onSubmit, onReport, isSubmitting = false }: DownvoteModalProps) {
  const t = useTranslations('community');
  const [reason, setReason] = useState<DownvoteReason | null>(null);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason(null);
      setComment('');
    }
  }, [isOpen]);

  const trimmed = comment.trim();
  const canSubmit = reason !== null && (reason !== 'other' || trimmed.length > 0) && !isSubmitting;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('downvote_title')} description={t('downvote_hint')} size="sm">
      {/* The modal is the raised surface, so the comment's raised label paints that. */}
      <form
        className="space-y-4 [--field-surface:var(--surface-raised)]"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit && reason) onSubmit(reason, trimmed || undefined);
        }}
      >
        {/* Whole rows, 44px tall, so the reason is chosen by its words and not by a 13px dot. */}
        <fieldset className="-mx-3">
          <legend className="sr-only">{t('downvote_title')}</legend>
          {REASONS.map((r) => (
            <label key={r} className="menu-item min-h-11 has-checked:font-medium has-checked:text-ink-primary">
              <input
                type="radio"
                name="downvote-reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="h-4 w-4 shrink-0 accent-brand"
              />
              {t(`reason_${r}`)}
            </label>
          ))}
        </fieldset>
        <FloatingInput
          multiline
          label={reason === 'other' ? t('comment_label_required') : t('comment_label')}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={500}
          rows={3}
          endHint={`${comment.length}/500`}
        />
        <div className="flex items-center justify-between gap-3">
          {onReport ? (
            <button type="button" onClick={onReport} className="text-sm text-ink-secondary underline">
              {t('report_link')}
            </button>
          ) : <span />}
          <Button type="submit" disabled={!canSubmit} loading={isSubmitting}>
            {t('submit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

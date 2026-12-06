'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Modal } from '@/shared/ui';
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
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit && reason) onSubmit(reason, trimmed || undefined);
        }}
      >
        <fieldset className="space-y-2">
          <legend className="sr-only">{t('downvote_title')}</legend>
          {REASONS.map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-2 text-sm text-ink-primary">
              <input type="radio" name="downvote-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
              {t(`reason_${r}`)}
            </label>
          ))}
        </fieldset>
        <label className="block space-y-1 text-sm text-ink-secondary">
          {reason === 'other' ? t('comment_label_required') : t('comment_label')}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border border-edge-rule bg-surface p-2 text-sm text-ink-primary"
          />
        </label>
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

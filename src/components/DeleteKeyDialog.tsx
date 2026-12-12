import { useId, useRef, useState } from 'react';
import { AlertTriangle, KeyRound, ShieldAlert, Trash2 } from 'lucide-react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import { useI18n } from '../i18n/context';

export interface DeleteKeyTarget {
  id: string;
  label: string;
  fingerprintShort: string;
  hasBackupDownloaded?: boolean;
  lastBackupAt?: string | null;
  hasBackupVerified?: boolean;
}

interface DeleteKeyDialogProps {
  open: boolean;
  target: DeleteKeyTarget | null;
  onCancel: () => void;
  onConfirm: (id: string) => void | Promise<void>;
}

/**
 * Irreversible-action guard for "Delete local key".
 *
 * A browser `confirm()` cannot show backup state, so the artist had no way to
 * see whether this key was ever exported before destroying it. This dialog
 * shows the backup status, states the consequence (past signatures stay valid,
 * but nothing can be signed with this key again), and requires an explicit
 * acknowledgement before the destructive button enables.
 */
export function DeleteKeyDialog({ open, target, onCancel, onConfirm }: DeleteKeyDialogProps) {
  const { locale } = useI18n();
  const isJa = locale === 'ja';
  const titleId = useId();
  const descId = useId();
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useAccessibleModal(open, onCancel, cancelRef);

  // Reset the acknowledgement when a different key is targeted, without an
  // effect: derive it during render from the id the box was checked for.
  if (open && target && armedFor !== target.id) {
    setArmedFor(target.id);
    setAcknowledged(false);
    setBusy(false);
  }

  if (!open || !target) return null;

  const backedUp = Boolean(target.lastBackupAt || target.hasBackupDownloaded);
  const exportNote = target.lastBackupAt
    ? isJa
      ? `最終エクスポート: ${new Date(target.lastBackupAt).toLocaleString()}`
      : `Last exported: ${new Date(target.lastBackupAt).toLocaleString()}`
    : target.hasBackupVerified
      ? isJa
        ? '（バックアップの再読込確認済み）'
        : '(backup re-open verified)'
      : null;

  const handleConfirm = async () => {
    if (!acknowledged || busy) return;
    setBusy(true);
    try {
      await onConfirm(target.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="delete-key-dialog"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#041226]/80 backdrop-blur-md p-4"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={isJa ? '閉じる' : 'Close'}
        onClick={onCancel}
        className="fixed inset-0 cursor-default"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative z-10 w-full max-w-md rounded-2xl border border-rose-400/35 bg-gradient-to-b from-[#2a0f1c]/96 to-[#12060f]/98 p-5 text-rose-50 shadow-[0_24px_80px_rgba(40,4,16,0.75)] space-y-4 focus:outline-none"
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-300 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <h2 id={titleId} className="text-base font-bold">
              {isJa ? 'この秘密鍵を削除しますか？' : 'Delete this signing key?'}
            </h2>
            <p id={descId} className="text-xs text-rose-100/85 leading-relaxed">
              {isJa
                ? 'この操作は取り消せません。鍵を削除すると、この鍵で新しい作品に署名できなくなります（過去の署名の検証は有効なままです）。'
                : 'This cannot be undone. After deletion you cannot sign new artwork with this key (signatures already made remain valid).'}
            </p>
          </div>
        </div>

        <dl className="rounded-xl border border-rose-400/25 bg-rose-950/30 p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-rose-300" aria-hidden="true" />
            <dt className="sr-only">{isJa ? '鍵' : 'Key'}</dt>
            <dd className="font-semibold break-all">
              {target.label} · {target.fingerprintShort}
            </dd>
          </div>
          <div className="flex items-start gap-1.5">
            {backedUp ? (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-emerald-300 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
            )}
            <dd className={backedUp ? 'text-emerald-100' : 'text-amber-100'}>
              {backedUp
                ? isJa
                  ? 'バックアップの書き出し記録があります。'
                  : 'A backup export is recorded for this key.'
                : isJa
                  ? 'バックアップの書き出し記録がありません。このまま削除すると復旧できません。'
                  : 'No backup export is recorded. If you delete now, the key cannot be recovered.'}
              {exportNote ? ` ${exportNote}` : ''}
            </dd>
          </div>
        </dl>

        <label className="flex items-start gap-2.5 text-xs leading-relaxed cursor-pointer">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            data-testid="delete-key-ack-checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-rose-400"
          />
          <span>
            {isJa
              ? 'バックアップの有無を確認し、この鍵を復旧できないことを理解しました。'
              : 'I checked my backups and understand this key cannot be recovered.'}
          </span>
        </label>

        <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-300/40 px-4 py-2 text-sm font-semibold text-rose-50 hover:bg-rose-400/10"
          >
            {isJa ? 'キャンセル' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!acknowledged || busy}
            data-testid="delete-key-confirm-btn"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-sm font-bold text-white hover:bg-rose-400 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? (isJa ? '削除中…' : 'Deleting…') : isJa ? '鍵を削除' : 'Delete key'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

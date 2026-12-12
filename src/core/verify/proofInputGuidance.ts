/**
 * Turns a pasted verification input into either a clear diagnosis of *why it
 * cannot work*, or a plain classification of a fetch failure.
 *
 * Motivation (v5 P1): the verify box accepted anything and then failed with a
 * generic message. People paste an image URL, a page URL, or the artwork hash
 * itself and are left guessing. These helpers keep that guesswork out of the UI.
 */

export type ProofInputIssueKind =
  | 'empty'
  | 'whitespace'
  | 'remote-image-url'
  | 'remote-page-url'
  | 'artwork-hash'
  | 'too-long';

export interface ProofInputIssue {
  kind: ProofInputIssueKind;
  /** The offending fragment, trimmed for display. */
  detail: string;
}

const IMAGE_OR_FILE_URL = /^https?:\/\/\S+\.(png|jpe?g|webp|gif|pdf|zip|psd|clip|procreate|kra|sai2|af)(\?\S*)?$/i;

/**
 * True for inputs that are obviously not a proof token, `#proof=` link, online
 * proof URL, CID, or portable bundle. Returns null when the input may be valid.
 */
export function diagnoseProofInput(raw: string): ProofInputIssue | null {
  const value = raw.trim();
  if (value.length === 0) return { kind: 'empty', detail: '' };
  if (/\s/.test(value) && !value.startsWith('{')) {
    return { kind: 'whitespace', detail: value.slice(0, 60) };
  }
  if (IMAGE_OR_FILE_URL.test(value)) {
    return { kind: 'remote-image-url', detail: value.slice(0, 120) };
  }
  if (/^https?:\/\//i.test(value) && !value.includes('#')) {
    return { kind: 'remote-page-url', detail: value.slice(0, 120) };
  }
  if (/^[0-9a-f]{64}$/i.test(value)) {
    return { kind: 'artwork-hash', detail: value };
  }
  if (value.length > 8192) return { kind: 'too-long', detail: String(value.length) };
  return null;
}

export type ProofFetchFailureKind =
  | 'offline'
  | 'not-found'
  | 'conflicting'
  | 'undecryptable'
  | 'network'
  | 'unknown';

export interface ProofFetchFailure {
  kind: ProofFetchFailureKind;
  message: string;
}

/** Classify a thrown verification error so the UI can suggest a next step. */
export function classifyProofFetchFailure(
  error: unknown,
  options: { online: boolean } = { online: true },
): ProofFetchFailure {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const lower = message.toLowerCase();

  if (!options.online || lower.includes('offline')) {
    return { kind: 'offline', message };
  }
  if (lower.includes('multiple conflicting proofs')) {
    return { kind: 'conflicting', message };
  }
  if (lower.includes('none could be decrypted')) {
    return { kind: 'undecryptable', message };
  }
  if (
    lower.includes('unavailable or unreadable') ||
    lower.includes('not found') ||
    lower.includes('no proof')
  ) {
    return { kind: 'not-found', message };
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed')
  ) {
    return { kind: 'network', message };
  }
  return { kind: 'unknown', message };
}

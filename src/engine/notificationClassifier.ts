export type NotificationTone = 'success' | 'error' | 'warning' | 'info';

export interface NotificationItem {
  id: string;
  message: string;
  tone: NotificationTone;
  durationMs: number;
  createdAt: number;
}

const ERROR_PATTERNS = [
  /\bgagal\b/i,
  /\berror\b/i,
  /\bfailed\b/i,
  /\btidak valid\b/i,
  /\binvalid\b/i,
  /\btidak ditemukan\b/i,
  /\bnot found\b/i,
  /\bdihentikan\b/i,
  /\baborted\b/i,
  /\bditolak\b/i,
  /\bcorrupt\b/i,
  /\bkesalahan\b/i,
];

const WARNING_PATTERNS = [
  /\bperingatan\b/i,
  /\bwarning\b/i,
  /\bbelum\b/i,
  /\bkosong\b/i,
  /\bempty\b/i,
  /\bluar\b/i,
  /\boutside\b/i,
  /\bdibatalkan\b/i,
  /\bcancel/i,
  /\bminimal\b/i,
  /\bharus\b/i,
  /\bpilih\b.*\bterlebih dahulu\b/i,
  /\bselect\b.*\bfirst\b/i,
];

const SUCCESS_PATTERNS = [
  /\bberhasil\b/i,
  /\btersimpan\b/i,
  /\bdisimpan\b/i,
  /\bsaved\b/i,
  /\bsuccess/i,
  /\bsucceeded\b/i,
  /\bselesai\b/i,
  /\bcompleted\b/i,
  /\bdisinkron/i,
  /\bsynced\b/i,
  /\bdiunduh\b/i,
  /\bdownloaded\b/i,
  /\bdiekspor\b/i,
  /\bexported\b/i,
  /\bdiimpor\b/i,
  /\bimported\b/i,
  /\bditambahkan\b/i,
  /\badded\b/i,
  /\bdimuat\b/i,
  /\bloaded\b/i,
  /\bdipulihkan\b/i,
  /\brestored\b/i,
  /\bdihapus\b/i,
  /\bdeleted\b/i,
  /\bdisalin\b/i,
  /\bcopied\b/i,
  /\bdigabungkan\b/i,
  /\bmerged\b/i,
  /\bdipecah\b/i,
  /\bsplit\b/i,
];

/**
 * Classifies a plain toast string into a semantic notification tone so every
 * existing showToast() call automatically renders with the right icon & label.
 */
export function classifyNotificationTone(message: string): NotificationTone {
  const text = (message || '').trim();
  if (!text) return 'info';
  if (ERROR_PATTERNS.some((re) => re.test(text))) return 'error';
  if (WARNING_PATTERNS.some((re) => re.test(text))) return 'warning';
  if (SUCCESS_PATTERNS.some((re) => re.test(text))) return 'success';
  return 'info';
}

export function getNotificationDurationMs(tone: NotificationTone): number {
  switch (tone) {
    case 'error':
      return 7200;
    case 'warning':
      return 5600;
    case 'success':
      return 4400;
    case 'info':
    default:
      return 4800;
  }
}

export function getNotificationToneLabel(tone: NotificationTone, lang: 'id' | 'en'): string {
  if (lang === 'en') {
    switch (tone) {
      case 'success':
        return 'Completed';
      case 'error':
        return 'Action Failed';
      case 'warning':
        return 'Notice';
      case 'info':
      default:
        return 'System Update';
    }
  }
  switch (tone) {
    case 'success':
      return 'Berhasil';
    case 'error':
      return 'Gagal';
    case 'warning':
      return 'Perhatian';
    case 'info':
    default:
      return 'Informasi';
  }
}

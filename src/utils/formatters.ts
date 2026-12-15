const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export function toDatePickerValue(dateStr: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  // Parse JS Date strings like "Thu Aug 20 2026 00:00:00 GMT+0700..." or ISO strings
  if (/^[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{4}/.test(trimmed) || /^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const dt = new Date(trimmed);
    if (!Number.isNaN(dt.getTime())) {
      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return '';
}

export function formatThaiDateFromInput(dateStr: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  const normalized = toDatePickerValue(trimmed);
  if (normalized) {
    const [y, m, d] = normalized.split('-').map((n) => parseInt(n, 10));
    if (y && m && d) {
      const thaiYear = y > 2400 ? y : y + 543;
      const monthName = THAI_MONTHS[m - 1] || '';
      return `${d} ${monthName} พ.ศ. ${thaiYear}`;
    }
  }
  return trimmed;
}

export function formatIsoTimestampThai(iso: string): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const day = dt.getDate();
  const month = THAI_MONTHS[dt.getMonth()] || '';
  const year = dt.getFullYear() + 543;
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} · ${hh}:${mm} น.`;
}

export function getCurrentBuddhistYear(): string {
  return String(new Date().getFullYear() + 543);
}

export const PUBLIC_APP_URL_STORAGE_KEY = 'takhian_public_app_url';

export function getSavedPublicAppUrl(): string {
  try {
    return localStorage.getItem(PUBLIC_APP_URL_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function savePublicAppUrl(url: string): void {
  try {
    const cleaned = normalizeBaseUrl(url);
    if (cleaned) {
      localStorage.setItem(PUBLIC_APP_URL_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(PUBLIC_APP_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return '';
  }
}

export function isPrivatePreviewUrl(rawUrl?: string): boolean {
  try {
    const u = new URL(rawUrl || window.location.href);
    return u.hostname.startsWith('ais-dev-') || u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function getSuggestedSharedPreviewUrl(): string {
  try {
    const u = new URL(window.location.href);
    if (u.hostname.startsWith('ais-dev-')) {
      u.hostname = u.hostname.replace(/^ais-dev-/, 'ais-pre-');
      u.search = '';
      u.hash = '';
      return u.origin;
    }
    return '';
  } catch {
    return '';
  }
}

export function buildParticipantRegistrationUrl(
  trainingId: string,
  overrideBaseUrl?: string
): string {
  const customBase = normalizeBaseUrl(overrideBaseUrl || getSavedPublicAppUrl() || '');
  if (customBase) {
    const url = new URL(customBase);
    url.searchParams.set('trainingId', trainingId);
    return url.toString();
  }

  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('trainingId', trainingId);
  return url.toString();
}

export function formatCertificateFullName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return '';
  if (/\s{2,}/.test(trimmed)) {
    return trimmed.replace(/\s{2,}/g, '  ');
  }
  const naMatch = trimmed.match(/^(.+?)\s+(ณ\s+\S+)$/);
  if (naMatch) {
    return `${naMatch[1]}  ${naMatch[2]}`;
  }
  const lastSpaceIdx = trimmed.lastIndexOf(' ');
  if (lastSpaceIdx > 0) {
    return `${trimmed.slice(0, lastSpaceIdx).trimEnd()}  ${trimmed.slice(lastSpaceIdx + 1).trimStart()}`;
  }
  return trimmed;
}

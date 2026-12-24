/**
 * Safe URL validation and normalization helpers.
 * Only permits http:// and https:// URLs to prevent broken/fake links or javascript: URIs.
 */

export function normalizeSafeUrl(raw: string | null | undefined): string {
  const value = (raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidOptionalUrl(raw: string | null | undefined): boolean {
  const value = (raw || '').trim();
  if (!value) return true;
  return normalizeSafeUrl(value).length > 0;
}

export function isValidLinkedInUrl(raw: string | null | undefined): boolean {
  const normalized = normalizeSafeUrl(raw);
  if (!normalized) return !(raw || '').trim();
  try {
    const host = new URL(normalized).hostname.toLowerCase();
    return host === 'linkedin.com' || host.endsWith('.linkedin.com');
  } catch {
    return false;
  }
}

export function validateUrlMap(entries: Array<{ label: string; value: string | null | undefined; linkedInOnly?: boolean }>): string | null {
  for (const item of entries) {
    const raw = (item.value || '').trim();
    if (!raw) continue;
    if (!isValidOptionalUrl(raw)) {
      return `${item.label} must start with https:// or http:// (e.g., https://example.com).`;
    }
    if (item.linkedInOnly && !isValidLinkedInUrl(raw)) {
      return `${item.label} must be a valid linkedin.com URL.`;
    }
  }
  return null;
}

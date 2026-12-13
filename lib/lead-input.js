import {
  MEDIA_ALIASES,
  REQUESTED_MEDIA,
  REQUESTED_MEDIA_SET,
  normalizeAdvertiserUrl,
} from '../assets/lead-input-policy-20261214-v1.js';
import { domainToUnicode } from 'node:url';

export { REQUESTED_MEDIA, normalizeAdvertiserUrl };

export function normalizeAdvertiserUrls(values, limit = 5) {
  const urls = [];
  for (const value of Array.isArray(values) ? values : []) {
    const result = normalizeAdvertiserUrl(value);
    if (!result.ok) return result;
    if (!urls.includes(result.value)) urls.push(result.value);
    if (urls.length >= limit) break;
  }
  return urls.length ? { ok: true, value: urls } : { ok: false, error: 'missing' };
}

export function normalizeRequestedMedia(values) {
  const normalized = [];
  for (const value of Array.isArray(values) ? values : []) {
    const clean = String(value ?? '').trim();
    const mapped = MEDIA_ALIASES.get(clean) || clean;
    if (REQUESTED_MEDIA_SET.has(mapped) && !normalized.includes(mapped)) normalized.push(mapped);
  }
  return normalized;
}

export function normalizeServiceValues(values, limit = 20) {
  const normalized = [];
  for (const value of Array.isArray(values) ? values : []) {
    const clean = String(value ?? '').trim().slice(0, 80);
    if (clean && !normalized.includes(clean)) normalized.push(clean);
    if (normalized.length >= limit) break;
  }
  return normalized;
}

function safeDecode(value) {
  let decoded = value;
  for (let depth = 0; depth < 3; depth += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }
  return decoded;
}

export function restrictedAdvertiserSearchText(values) {
  return (Array.isArray(values) ? values : [])
    .map(value => {
      const raw = String(value ?? '').trim();
      const decodedRaw = safeDecode(raw);
      try {
        const parsed = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
        return `${decodedRaw} ${domainToUnicode(parsed.hostname)} ${safeDecode(parsed.pathname)} ${safeDecode(parsed.search)}`.toLowerCase();
      } catch {
        return decodedRaw.toLowerCase();
      }
    })
    .join('\n');
}

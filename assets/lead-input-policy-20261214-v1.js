const MEDIA_ALIASES = new Map([
  ['Google Ads', 'Google'],
  ['X (구 Twitter)', 'X'],
  ['LinkedIn Ads', 'LinkedIn'],
  ['Toss Ads', 'Toss'],
]);

export const REQUESTED_MEDIA = Object.freeze([
  'Meta',
  'Google',
  'NAVER',
  'Kakao',
  'TikTok',
  'YouTube',
  '당근',
  'Toss',
  'X',
  'LinkedIn',
  'Apple Search Ads',
  '기타',
]);

export const REQUESTED_MEDIA_SET = new Set(REQUESTED_MEDIA);
export { MEDIA_ALIASES };

const BLOCKED_PORTAL_DOMAINS = [
  'google.com',
  'google.co.kr',
  'naver.com',
  'daum.net',
  'bing.com',
];
const PLATFORM_DOMAINS = [
  'facebook.com',
  'instagram.com',
  'youtube.com',
  'tiktok.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'kakao.com',
];
const PLACEHOLDER_DOMAINS = [
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'yourbrand.com',
];
const RESERVED_PLATFORM_PATHS = new Set([
  'about',
  'accounts',
  'explore',
  'help',
  'home',
  'login',
  'privacy',
  'search',
  'settings',
  'signup',
]);

function cleanHostname(hostname) {
  return hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

function domainMatches(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function hasMeaningfulPath(url) {
  return url.pathname.split('/').filter(Boolean).length > 0;
}

function firstPathSegment(url) {
  return (url.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
}

function isIpAddress(hostname) {
  const unwrapped = hostname.replace(/^\[|\]$/g, '');
  if (unwrapped.includes(':')) return true;
  const parts = unwrapped.split('.');
  return parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function isAllowedHostedBrandPage(hostname, url) {
  const allowedHosts = new Set([
    'smartstore.naver.com',
    'm.smartstore.naver.com',
    'blog.naver.com',
    'm.blog.naver.com',
    'brand.naver.com',
    'm.brand.naver.com',
    'cafe.naver.com',
    'm.cafe.naver.com',
    'place.naver.com',
    'm.place.naver.com',
    'sites.google.com',
  ]);
  if (allowedHosts.has(hostname)) {
    return hasMeaningfulPath(url) && !RESERVED_PLATFORM_PATHS.has(firstPathSegment(url));
  }
  if (hostname === 'map.naver.com') {
    return /(?:^|\/)place(?:\/|$)/i.test(url.pathname);
  }
  return false;
}

export function normalizeAdvertiserUrl(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, error: 'missing' };

  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'invalid' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) return { ok: false, error: 'invalid' };
  if (parsed.username || parsed.password) return { ok: false, error: 'invalid' };

  const hostname = cleanHostname(parsed.hostname);
  if (!hostname || !hostname.includes('.') || isIpAddress(hostname)) {
    return { ok: false, error: 'placeholder' };
  }
  if (PLACEHOLDER_DOMAINS.some(domain => domainMatches(hostname, domain))) {
    return { ok: false, error: 'placeholder' };
  }
  if (hostname === 'play.google.com') {
    const isAppDetail = parsed.pathname.startsWith('/store/apps/details') && parsed.searchParams.has('id');
    if (!isAppDetail) return { ok: false, error: 'generic' };
  } else if (hostname === 'apps.apple.com') {
    const isAppDetail = /\/app\/(?:[^/]+\/)?id\d+(?:\/|$)/i.test(parsed.pathname);
    if (!isAppDetail) return { ok: false, error: 'generic' };
  } else if (isAllowedHostedBrandPage(hostname, parsed)) {
    // Hosted brand destinations are allowed even though their registrable domain is a portal.
  } else if (BLOCKED_PORTAL_DOMAINS.some(domain => domainMatches(hostname, domain))) {
    return { ok: false, error: 'generic' };
  } else if (PLATFORM_DOMAINS.some(domain => domainMatches(hostname, domain))) {
    if (!hasMeaningfulPath(parsed) || RESERVED_PLATFORM_PATHS.has(firstPathSegment(parsed))) {
      return { ok: false, error: 'generic' };
    }
  }

  parsed.hostname = hostname;
  parsed.hash = '';
  return { ok: true, value: parsed.toString() };
}


export const CONSUMER_EMAIL_DOMAINS = Object.freeze([
  'naver.com',
  'gmail.com',
  'yahoo.com',
  'yahoo.co.kr',
  'daum.net',
  'kakao.com',
  'hanmail.net',
  'nate.com',
  'hotmail.com',
  'hotmail.co.kr',
  'outlook.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'dreamwiz.com',
  'korea.com',
  'chol.com',
  'hanmir.com',
  'empal.com',
  'freechal.com',
  'paran.com',
]);

const CONSUMER_EMAIL_DOMAIN_SET = new Set(CONSUMER_EMAIL_DOMAINS);

export function consumerEmailDomain(value) {
  const email = String(value ?? '').trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return '';
  return email.slice(at + 1).replace(/\.$/, '');
}

export function isConsumerEmail(value) {
  return CONSUMER_EMAIL_DOMAIN_SET.has(consumerEmailDomain(value));
}

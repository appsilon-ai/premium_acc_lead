import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAdvertiserUrl,
  normalizeAdvertiserUrls,
  normalizeRequestedMedia,
  normalizeServiceValues,
  restrictedAdvertiserSearchText,
} from '../lib/lead-input.js';

test('advertiser URLs add https and preserve real brand destinations', () => {
  assert.deepEqual(normalizeAdvertiserUrl('brand.example.co.kr/shop'), {
    ok: true,
    value: 'https://brand.example.co.kr/shop',
  });
  assert.equal(normalizeAdvertiserUrl('https://facebook.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://smartstore.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://play.google.com/store/apps/details?id=com.appsilon.app').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://apps.apple.com/kr/app/appsilon/id123456789').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://apps.apple.com/kr/app/id6448311069').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://blog.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://m.blog.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://m.smartstore.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://brand.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://m.brand.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://cafe.naver.com/appsilon').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://place.naver.com/restaurant/123').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://m.place.naver.com/restaurant/123').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://map.naver.com/p/entry/place/123').ok, true);
  assert.equal(normalizeAdvertiserUrl('https://sites.google.com/view/appsilon').ok, true);
});

test('generic portals, platform homepages, placeholders and non-web protocols are rejected', () => {
  for (const value of [
    'naver.com', 'm.naver.com', 'search.naver.com', 'blog.naver.com', 'm.blog.naver.com', 'cafe.naver.com',
    'm.brand.naver.com', 'place.naver.com', 'm.place.naver.com', 'map.naver.com', 'map.naver.com/p/search/test', 'naver.com.',
    'https://google.com/search?q=test', 'google.co.kr', 'www.google.com.',
    'facebook.com', 'm.facebook.com', 'facebook.com/login', 'www.youtube.com',
    'yourbrand.com', '1.2.3.4', 'http://192.168.0.1',
  ]) {
    assert.equal(normalizeAdvertiserUrl(value).ok, false, value);
  }
  assert.equal(normalizeAdvertiserUrl('ftp://brand.example.com').ok, false);
  assert.equal(normalizeAdvertiserUrl('https://play.google.com/store/apps').ok, false);
  assert.equal(normalizeAdvertiserUrl('https://apps.apple.com/kr/charts').ok, false);
});

test('URL lists are normalized, deduplicated and fail closed on a generic entry', () => {
  assert.deepEqual(normalizeAdvertiserUrls(['brand.co.kr', 'https://brand.co.kr/']), {
    ok: true,
    value: ['https://brand.co.kr/'],
  });
  assert.deepEqual(normalizeAdvertiserUrls(['brand.co.kr', 'naver.com']), { ok: false, error: 'generic' });
});

test('requested media use the Studio services contract and deduplicate aliases', () => {
  assert.deepEqual(
    normalizeRequestedMedia(['Meta', 'Google Ads', 'Google', 'X (구 Twitter)', 'unknown']),
    ['Meta', 'Google', 'X'],
  );
});

test('legacy landing service values remain intact while being trimmed and deduplicated', () => {
  assert.deepEqual(
    normalizeServiceValues(['Pinterest', ' 기타 제휴 문의 ', 'Pinterest', '', null]),
    ['Pinterest', '기타 제휴 문의'],
  );
});

test('restricted-industry matching preserves case, decoded paths and unicode domains', () => {
  const text = restrictedAdvertiserSearchText([
    'https://brand.com/Casino',
    'brand.com/%EC%B9%B4%EC%A7%80%EB%85%B8',
    '도박사이트.com',
    'xn--hq1bt1nzzdowi97o.com',
    'brand.com/%25EB%258F%2584%25EB%25B0%2595',
  ]);
  assert.match(text, /casino/);
  assert.match(text, /카지노/);
  assert.match(text, /도박/);
});

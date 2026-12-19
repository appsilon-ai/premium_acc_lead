import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const artwork = {
  "youtube": [
    960,
    215,
    "3a267e377da6066fc538b1ec21d3b6a5709a6371ae7b57c53b4f46235202af5e"
  ],
  "x-ads": [
    800,
    246,
    "1c5724ba78f4e907ad149880307c85af93d73f3c6380e48cd3b6f8c8989b1576"
  ],
  "twitter-ads": [
    599,
    189,
    "53e402044e922a6b5a1da571f939cef655d3c93540a0246034d5d46e878b1394"
  ],
  "linkedin": [
    1249,
    318,
    "96d693fd264920969a1325267d4e13d1e9a8ae54f0145582a2f0f8e9ea2ab9c3"
  ],
  "reddit": [
    1232,
    351,
    "446076c0edbbb045d29ed2d8b13ee8fc195abfa5c786feefee54b3104ad48616"
  ],
  "snapchat": [
    382,
    85,
    "ff537747b9167ac11b1f34949a3cbff93f52b08f2661f563920ff34b559daccf"
  ],
  "toss-ads": [
    330,
    67,
    "7859aaf6c65d8db260ced4d8d19a1052777ad6257226e7ca050fd6ddff07c6fa"
  ]
};
const routes = ['index.html', 'lp/meta/index.html', 'lp/metabonus/index.html'];
test('seven supplied full artworks retain approved bytes and RGBA dimensions', async () => {
  for (const [key, [width, height, hash]] of Object.entries(artwork)) {
    const data = await readFile(new URL('../logos/supplied-v8/' + key + '.png', import.meta.url));
    assert.equal(createHash('sha256').update(data).digest('hex'), hash, key);
    assert.equal(data.readUInt32BE(16), width, key);
    assert.equal(data.readUInt32BE(20), height, key);
    assert.equal(data[25], 6, key + ' must retain alpha');
  }
});
for (const route of routes) test(route + ' uses full supplied lockups without duplicate words or width shrink', async () => {
  const html = await readFile(new URL('../' + route, import.meta.url), 'utf8');
  for (const key of Object.keys(artwork).filter((k) => k !== 'twitter-ads')) assert.ok(html.includes('/logos/supplied-v8/' + key + '.png'), key);
  const imgs = [...html.matchAll(/<img [^>]*>/g)].map(m => m[0]);
  for (const img of imgs) {
    const src = img.match(/src=["']([^"']+)["']/)?.[1] || '';
    const file = src.split(/[?#]/)[0].split('/').at(-1);
    if (/^(toss(?:-ads|-user-cutout-v1|-tight-v2)?|youtube(?:-tight-v2)?|linkedin(?:-tight-v2)?|reddit|snapchat|x)[.](png|svg|webp|jpe?g)$/.test(file)) assert.ok(src.startsWith('/logos/supplied-v8/') || src.startsWith('/logos/mono-v1/') || ((route === 'lp/metabonus/index.html' && src.startsWith('/lp/metabonus/assets/media-gray-v1/')) || (route === 'lp/meta/index.html' && src.startsWith('/lp/meta/assets/media-gray-v1/'))), src);
  }
  assert.ok(html.includes('width:auto!important;height:24px!important;max-width:none!important;max-height:none!important'));
  assert.ok(html.includes('.media-marquee-cell img[data-supplied-logo]{height:18px!important}'));
  if (route === 'index.html') assert.ok(html.includes('filter:grayscale(1) invert(1)!important'));
  else {
    assert.ok(html.includes('id="media-marquee-color-height-v1"'));
    assert.ok(html.includes('height:22px!important'));
    assert.ok(html.includes('mix-blend-mode:normal;filter:none!important;opacity:1!important'));
  }
  assert.ok(!html.includes('data-supplied-logo]{filter:grayscale(1) brightness(0)'));
  for (const label of ['YouTube', 'LinkedIn Ads', 'Reddit Ads', 'Snapchat Ads']) assert.ok(!html.includes('<span>' + label + '</span>'), label);
  assert.ok(html.includes('.supplied-x-pair{display:flex;flex-direction:row;'));
  assert.ok(!html.includes('.supplied-x-pair{display:flex;flex-direction:column;'));
  assert.ok(html.includes('.media-logo:has(.supplied-x-pair){grid-column:span 2}'));
  if (route === 'index.html') {
    assert.ok(html.includes('.media-detail .media-logo-wrap:has(.supplied-x-pair){height:auto;min-height:40px;flex-wrap:wrap}'));
    assert.ok(html.includes('.media-detail .supplied-x-pair{flex-basis:100%;justify-content:flex-start}'));
    assert.ok(html.includes('@media(min-width:901px) and (max-width:1023px)'));
  } else {
    assert.ok(html.includes('@media(min-width:761px){.media-connection-card:has(.supplied-x-pair){grid-template-columns:140px minmax(0,1fr) 78px}}'));
    assert.ok(html.includes('@media(min-width:641px) and (max-width:760px){.media-connection-card:has(img[data-supplied-logo]){grid-template-columns:140px minmax(0,1fr) 82px}}'));
    assert.ok(html.includes('@media(max-width:640px){.media-connection-card:has(img[data-supplied-logo]){grid-template-columns:104px minmax(0,1fr) 82px}}'));
  }
  const stack = [];
  let hiddenImages = 0;
  for (const token of html.matchAll(/<[/]?(?:div|img)(?: [^>]*|)>/g)) {
    const tag = token[0];
    if (tag.startsWith('</div')) stack.pop();
    else if (tag.startsWith('<div')) stack.push(stack.some(Boolean) || tag.includes('aria-hidden="true"'));
    else if (stack.some(Boolean) && tag.includes('data-supplied-logo')) { hiddenImages++; assert.ok(tag.includes('alt=""'), 'duplicate loop alt must be empty'); }
  }
  assert.equal(hiddenImages, route === 'index.html' ? 0 : 6); // hero duplicate loops now carry data-mono-logo artwork (tests/mono-media-slider.test.mjs)
  const pairs = html.split('class="supplied-x-pair"').length - 1;
  assert.equal(pairs, 2, 'one X/Twitter group in each existing X slot');
  assert.equal(html.split('data-supplied-logo="twitter-ads"').length - 1, 0, 'twitter ads logo removed (overlapped with X Ads)');
  if (route !== 'index.html') assert.equal(html.split('class="media-request-button"').length - 1, 21, 'no extra platform');
});

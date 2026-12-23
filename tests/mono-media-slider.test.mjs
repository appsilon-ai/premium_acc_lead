import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

// Top hero media slider on every partneragency.net landing page: appsilon.co.kr-style monochrome marquee.
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const routes = { '/': 'index.html', '/lp/meta': 'lp/meta/index.html', '/lp/metabonus': 'lp/metabonus/index.html' };
const brands = ['meta', 'google', 'tiktok', 'naver', 'kakao', 'toss-ads', 'youtube', 'linkedin'];
const TONE = [226, 232, 240];

function decode(path) {
  const b = readFileSync(new URL(path, root));
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  assert.equal(b[24], 8, path + ' bit depth');
  assert.equal(b[25], 6, path + ' must be RGBA');
  const chunks = [];
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o); if (b.toString('ascii', o + 4, o + 8) === 'IDAT') chunks.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const raw = inflateSync(Buffer.concat(chunks)), stride = w * 4, out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = y && x >= 4 ? out[(y - 1) * stride + x - 4] : 0;
      const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + [0, a, up, Math.floor((a + up) / 2), pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255;
    }
  }
  return { w, h, out, alpha: (x, y) => out[(y * w + x) * 4 + 3] };
}

function heroOf(html) {
  return html.match(/<(?:header class="snap-section hero"|header class="hero")[\s\S]*?<\/header>/)?.[0] || '';
}

for (const [route, file] of Object.entries(routes)) {
  test(`${route} hero carries the monochrome media slider with every brand in both loops`, () => {
    const html = read(file);
    const hero = heroOf(html);
    assert.ok(hero, 'hero found');
    const slider = hero.match(/<div class="hero-media-marquee[^"]*" data-mono-slider[\s\S]*?(?=<p class="hero-subtitle">|<div class="hero-cta-row">|<div class="hero-mega">|<h1>)/)?.[0] || '';
    assert.ok(slider, 'hero slider uses data-mono-slider');
    assert.equal((hero.match(/data-mono-slider/g) || []).length, 1);
    assert.equal((slider.match(/class="(?:hero-media-loop|media-marquee-loop)">/g) || []).length, 1);
    assert.equal((slider.match(/class="(?:hero-media-loop|media-marquee-loop)" aria-hidden="true"/g) || []).length, 1);
    const imgs = [...slider.matchAll(/<img [^>]*>/g)].map(m => m[0]);
    assert.equal(imgs.length, 16);
    for (const [i, img] of imgs.entries()) {
      const brand = brands[i % 8];
      assert.match(img, new RegExp(`data-mono-logo="${brand}" src="/logos/mono-v1/${brand}\\.png"`));
      assert.doesNotMatch(img, /data-supplied-logo|style=/);
      if (i >= 8) assert.match(img, /alt=""/, 'duplicate loop alt must be empty');
      else assert.doesNotMatch(img, /alt=""/, 'primary loop needs brand alt text');
    }
    // one shared style contract: no colour filter, equal full-artwork height, 42px / 28px edge-to-edge gaps
    const css = html.match(/<style id="mono-media-slider-v1">[\s\S]*?<\/style>/)?.[0] || '';
    assert.ok(css, 'mono slider style block');
    assert.ok(html.indexOf(css) < html.indexOf('</head>') && html.lastIndexOf('<style') <= html.indexOf(css) + 5, 'mono style is the last head style');
    assert.match(css, /\[data-mono-slider\] img\[data-mono-logo\]\{[^}]*height:20px!important[^}]*filter:none!important[^}]*opacity:1!important/);
    assert.match(css, /\[data-mono-slider\] \.hero-media-loop,\[data-mono-slider\] \.media-marquee-loop\{[^}]*gap:42px!important;padding-right:42px!important/);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*?gap:28px!important;padding-right:28px!important[\s\S]*?height:15px!important/);
    assert.match(css, /@keyframes monoMediaSlide\{to\{transform:translateX\(-50%\)\}\}/);
    assert.match(css, /prefers-reduced-motion:reduce\)\{[^}]*animation:none!important/);
    assert.doesNotMatch(css, /grayscale|invert\(|brightness\(/);
  });
}

test('mono-v1 artwork is one light tone, alpha-tight and keeps logo knockouts', () => {
  for (const brand of brands) {
    const { w, h, out, alpha } = decode(`logos/mono-v1/${brand}.png`);
    assert.equal(h, 96, brand + ' normalized artwork height');
    let l = w, t = h, r = -1, b = -1, zero = 0, opaque = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, a = out[o + 3];
      if (a === 0) zero++; else { assert.deepEqual([...out.subarray(o, o + 3)], TONE, `${brand} single tone at ${x},${y}`); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      if (a === 255) opaque++;
    }
    assert.deepEqual([l, t, r + 1, b + 1], [0, 0, w, h], brand + ' alpha bbox is tight');
    assert.ok(zero > 0 && opaque > 0, brand + ' alpha range 0..255');
  }
  const yt = decode('logos/mono-v1/youtube.png');
  assert.equal(yt.alpha(65, 47), 0, 'YouTube play glyph is negative space');
  assert.equal(yt.alpha(20, 47), 255, 'YouTube play box stays solid');
  const li = decode('logos/mono-v1/linkedin.png');
  assert.equal(li.alpha(340, 55), 0, 'LinkedIn "in" is negative space');
  assert.equal(li.alpha(327, 55), 255, 'LinkedIn box stays solid');
});

test('CEO-supplied 포커스미디어 and GS MEDIAMEET replace the old artwork on light surfaces', () => {
  for (const name of ['focus-media', 'mediameet']) {
    const { w, h, out } = decode(`logos/media-cutout-v2/${name}.png`);
    assert.equal(w, 600, name);
    let l = w, t = h, r = -1, b = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out[(y * w + x) * 4 + 3]) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    assert.deepEqual([l, t, r + 1, b + 1], [0, 0, w, h], name + ' alpha bbox is tight');
  }
  const home = read('index.html');
  assert.match(home, /data-ceo-logo="focus-media" src="\/logos\/media-cutout-v2\/focus-media\.png" alt="포커스미디어"/);
  assert.match(home, /data-ceo-logo="mediameet" src="\/logos\/media-cutout-v2\/mediameet\.png" alt="GS MEDIAMEET"/);
  const body = home.split('<body')[1];
  assert.doesNotMatch(body, /logos\/focus-media\.svg|logos\/mediameet\.svg|logos\/line\.jpg|class="text-logo yahoo"/);
  assert.match(body, /src="\/logos\/media-cutout-v1\/line\.png" alt="LINE Ads Platform"/);
  assert.match(body, /src="\/logos\/media-cutout-v1\/yahoo\.png" alt="Yahoo! DSP"/);
  for (const file of ['lp/meta/index.html', 'lp/metabonus/index.html']) {
    const html = read(file);
    assert.equal(html.split('/logos/media-cutout-v2/focus-media.png').length - 1, 2, file);
    assert.equal(html.split('/logos/media-cutout-v2/mediameet.png').length - 1, 2, file);
    assert.doesNotMatch(html, /media-cutout-v1\/(?:focus-media|mediameet)\.png/);
  }
  for (const file of ['lp/meta/index.html', 'lp/metabonus/index.html']) {
    const hero = heroOf(read(file));
    assert.doesNotMatch(hero, /hero-partner-lockup/);
  }
});

test('short /meta and /metabonus URLs still reach the landing pages', () => {
  const vercel = JSON.parse(read('vercel.json'));
  const metaRewrite = vercel.rewrites.find(r => r.source === '/meta' && !r.has);
  assert.ok(metaRewrite, 'missing /meta rewrite');
  assert.equal(metaRewrite.destination, '/lp/meta');
  for (const [source, destination] of [['/metabonus', '/lp/metabonus']]) {
    const rule = vercel.redirects.find(r => r.source === source && r.missing?.some(m => m.type === 'host' && m.value === 'ads.appsilon.co.kr'));
    assert.ok(rule, `missing legacy redirect for ${source}`);
    assert.equal(rule.destination, destination);
    assert.equal(rule.permanent, false);
  }
});

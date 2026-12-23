import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import vm from 'node:vm';

const html = await readFile(new URL('../lp/meta/index.html', import.meta.url), 'utf8');
const bonusHtml = await readFile(new URL('../lp/metabonus/index.html', import.meta.url), 'utf8');
const rootHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const experimentJs = await readFile(new URL('../assets/meta-experiment.js', import.meta.url), 'utf8');
const experimentCss = await readFile(new URL('../assets/meta-experiment.css', import.meta.url), 'utf8');
const leadControlsJs = await readFile(new URL('../assets/two-step-lead-controls.js', import.meta.url), 'utf8');
const leadControlsCss = await readFile(new URL('../assets/two-step-lead-controls.css', import.meta.url), 'utf8');
const leadInputPolicyJs = await readFile(new URL('../assets/lead-input-policy-20261214-v1.js', import.meta.url), 'utf8');

function runExperimentEntry({ path = '/lp/meta', cookie = '', persistCookie = true, randomValue = 1 } = {}) {
  let storedCookie = cookie;
  let replaced = '';
  const context = {
    location: {
      pathname: path,
      search: '?experiment=meta_bonus_v1&utm_source=qa',
      hash: '#apply',
      replace(value) { replaced = value; },
    },
    URLSearchParams,
    Uint32Array,
    crypto: { getRandomValues(array) { array[0] = randomValue; return array; } },
    window: {},
    document: {
      get cookie() { return storedCookie; },
      set cookie(value) { if (persistCookie) storedCookie = value.split(';')[0]; },
      documentElement: { classList: { add() {} } },
      addEventListener() {},
    },
  };
  vm.runInNewContext(experimentJs, context);
  return { replaced, storedCookie, experiment: context.window.metaLandingExperiment };
}

test('Meta experiment redirects both new arms once and fails open when cookies are blocked', () => {
  const bonusFirst = runExperimentEntry({ randomValue: 1 });
  assert.equal(bonusFirst.replaced, '/lp/metabonus?experiment=meta_bonus_v1&utm_source=qa#apply');
  const bonusSettled = runExperimentEntry({ path: '/lp/metabonus', cookie: bonusFirst.storedCookie, randomValue: 1 });
  assert.equal(bonusSettled.replaced, '');
  assert.equal(bonusSettled.experiment.variant, 'bonus');

  const controlFirst = runExperimentEntry({ randomValue: 2 });
  assert.equal(controlFirst.replaced, '/lp/meta?experiment=meta_bonus_v1&utm_source=qa#apply');
  const controlSettled = runExperimentEntry({ cookie: controlFirst.storedCookie, randomValue: 2 });
  assert.equal(controlSettled.replaced, '');
  assert.equal(controlSettled.experiment.variant, 'control');

  const blocked = runExperimentEntry({ persistCookie: false, randomValue: 1 });
  assert.equal(blocked.replaced, '');
  assert.equal(blocked.experiment.variant, 'none');
  const blockedBonusEntry = runExperimentEntry({ path: '/lp/metabonus', persistCookie: false, randomValue: 1 });
  assert.equal(blockedBonusEntry.replaced, '');
  assert.equal(blockedBonusEntry.experiment.variant, 'none');

  const cleanBonusFirst = runExperimentEntry({ path: '/meta', randomValue: 1 });
  assert.equal(cleanBonusFirst.replaced, '/metabonus?experiment=meta_bonus_v1&utm_source=qa#apply');
  const cleanBonusSettled = runExperimentEntry({ path: '/metabonus', cookie: cleanBonusFirst.storedCookie, randomValue: 1 });
  assert.equal(cleanBonusSettled.replaced, '');
  assert.equal(cleanBonusSettled.experiment.variant, 'bonus');
  const cleanControlSettled = runExperimentEntry({ path: '/meta', cookie: cleanBonusFirst.storedCookie, randomValue: 1 });
  assert.equal(cleanControlSettled.replaced, '/metabonus?experiment=meta_bonus_v1&utm_source=qa#apply');
});

test('Meta landing keeps one clear proposition and one semantic H1', () => {
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.equal((html.match(/class="hero-line"/g) || []).length, 0);
  assert.doesNotMatch(html, /기존 캠페인과 데이터의 이전 가능 범위를 먼저 점검합니다/);
  assert.match(html, /<h1>Meta 해외매체 카드결제<span class="hero-loss">5\.4% 아끼고 보너스도 받으세요<\/span><\/h1>/);
  assert.match(html, /광고비를 카드 대신 계좌결제로 바꾸면 해외 결제 비용을 줄이고, 매체별 리워드도 받을 수 있어요/);
  assert.doesNotMatch(html, /hero-rate|hero-proof-note/);
  assert.doesNotMatch(html, /logo-lockup appsilon/);
  assert.doesNotMatch(html, /내 지원금 확인|내 돈 찾으러 가기/);
  assert.doesNotMatch(html, /meta-story-ui|home-story-ui|story-nav|guided-nav/);
  assert.doesNotMatch(bonusHtml, /meta-story-ui|home-story-ui|story-nav|guided-nav/);
});

test('Meta landing reuses verified first-party operator and media assets', () => {
  for (const asset of ['../../logos/appsilon.png', '../../logos/meta.svg', '../../logos/google.svg', '../../logos/media-cutout-v1/tiktok.png']) {
    assert.ok(html.includes(asset), `missing asset ${asset}`);
  }
  for (const copy of ['앱실론코퍼레이션(주)', '810-81-01685']) {
    assert.ok(html.includes(copy), `missing operator proof ${copy}`);
  }
  assert.match(html, /서울 강남구 역삼로 136길, 6층 \(신명빌딩\)/);
  assert.match(html, /<a class="footer-home-link" href="https:\/\/www\.appsilon\.co\.kr" target="_blank" rel="noopener" data-appsilon-home="footer_text">공식 홈페이지 appsilon\.co\.kr<\/a>/);
  assert.match(html, /<p class="consent-note">신청 시 입력하신 정보는 앱실론코퍼레이션\(주\) <a class="consent-detail" href="\/#privacy-policy" target="_blank" rel="noopener">개인정보 수집·이용 안내<\/a>에 따라 광고비 진단과 연락에만 활용됩니다\.<\/p>/);
  assert.doesNotMatch(html, /privacy-consent|type="checkbox" required|수집·이용에 동의합니다|목적: 광고비 진단 및 연락|보유·이용 기간: 2년/);
  assert.doesNotMatch(html, /영동대로128길|보유 기간: 12개월|href="https:\/\/appsilon\.kr">운영사 홈페이지/);
});

test('Meta landing preserves lead API and required payload contract', () => {
  assert.match(html, /fetch\('\/api\/lead'/);
  for (const field of ['company', 'name', 'email', 'phone', 'budget']) {
    assert.match(html, new RegExp(`name="${field}"`));
  }
  assert.match(html, /const requestedMedia=window\.twoStepLeadControls\?\.requestedMedia\(\)\|\|\[\]/);
  assert.match(html, /const services=\[\.\.\.new Set\(\[\.\.\.requestedServices,\.\.\.mediaSelections\.map/);
  assert.match(html, /landingForm:'two_step_media_v2',services,serviceType:\['계정 임대만'\]/);
  assert.match(html, /selectedMedia:mediaSelections/);
  assert.match(html, /희망 매체 및 월 사용금액\(만원\)/);
  assert.match(html, /serviceType:\['계정 임대만'\]/);
  assert.match(html, /form\.dataset\.submissionKey\|\|conversionId\(\)/);
  assert.match(html, /form\.dataset\.submissionKey=submissionKey/);
  assert.match(html, /submissionKey,submittedAt:/);
  assert.match(html, /metaEventId,fbp:metaIds\.fbp,fbc:metaIds\.fbc/);
  assert.match(html, /event_id:payload\.metaEventId/);
  assert.match(html, /function metaBrowserIdentifiers\(\)/);
  assert.match(html, /try\{return decodeURIComponent\(raw\)\}catch\(error\)\{return raw\}/);
  assert.match(html, /광고할 웹사이트\/앱 주소를 알려주세요/);
  assert.match(html, /name=\"url\" type=\"url\"[^>]*required/);
  assert.match(html, /urls:\[advertiserUrl\],url:advertiserUrl/);
  assert.match(html, /function receiptCopy\(receipt\)/);
  assert.match(html, /\/api\/lead-status\?submissionKey=/);
  assert.match(html, /입력하신 휴대폰 번호로 접수 안내 문자를 보내드렸습니다/);
  assert.doesNotMatch(html, /status\.textContent='신청이 접수되었습니다\. 평일 24시간 이내 담당자가 연락드립니다\.'/);
});

test('Meta landing groups the existing lead fields into two wizard steps', () => {
  const form = html.match(/<form class="lead-form"[\s\S]*?<\/form>/)?.[0] || '';
  const orderedSteps = [...form.matchAll(/data-form-step="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(orderedSteps, ['budget', 'industry', 'company', 'name', 'email', 'phone']);
  assert.match(html, /dataset\.formStep='url'/);
  assert.match(html, /insertBefore\(urlStep,phoneStep\)/);
  assert.match(html, /fields:\['primaryMedia','budget','industry'\]/);
  assert.match(html, /fields:\['company','url','name','email','phone'\]/);
  assert.match(html, /textContent='1 \/ 2'/);
  assert.match(html, /setAttribute\('aria-valuemax','2'\)/);
  assert.match(form, /class="wizard-back"/);
  assert.match(form, /class="wizard-next"/);
  assert.doesNotMatch(form, /class="form-grid"/);
  assert.match(html, /function setFormStep\(/);
  assert.match(html, /function validateFormStep\(/);
  assert.match(html, /form_step_complete/);
  assert.match(html, /event\.key==='Enter'/);
});

test('Meta landing collects the exact monthly budget as a whole number in 만원 units', () => {
  const budgetStep = html.match(/<section class="form-step" data-form-step="budget">[\s\S]*?<\/section>/)?.[0] || '';
  assert.match(budgetStep, /<input id="budget" name="budget" type="number" min="0" step="1" inputmode="numeric" placeholder="예: 7500" required aria-describedby="budget-support-note">/);
  assert.match(budgetStep, /<span aria-hidden="true">만원<\/span>/);
  assert.match(budgetStep, /만원 단위로 실제 월 평균 광고비를 입력해주세요/);
  assert.match(budgetStep, /id="budget-support-note"[^>]*role="status"[^>]*aria-live="polite"[^>]*hidden>Meta는 월 최저 1,500만 원 이상 사용한 고객사만 지원이 가능합니다\.<\/p>/);
  assert.doesNotMatch(budgetStep, /<select|option value="(?:500|1000|5000|10000)"/);
  assert.match(html, /invalid\.name==='budget'\?'만원 단위의 0 이상 정수를 입력해주세요\.'/);
  assert.match(html, /exactBudgetInput\.max='999999999'/);
  assert.match(html, /\/\^\\d\+\$\/\.test\(raw\)/);
  assert.match(html, /exactBudgetInput\.setCustomValidity/);
  assert.match(html, /budgetSupportNote\.hidden=!\(primaryMediaInput\?\.value==='Meta'&&valid&&amount<1500\)/);
  assert.match(html, /budget_manwon:budgetManwon/);
  assert.match(html, /budget_tier:budgetTier/);
  assert.match(html, /budgetManwon>=10000\?1000:budgetManwon>=5000\?200:budgetManwon>=1000\?50:10/);
});

test('Meta landing has responsive and reduced-motion safeguards', () => {
  assert.match(html, /@media \(max-width:640px\)/);
  assert.match(html, /\.faq-wrap\{grid-template-columns:1fr;gap:12px;margin-top:24px\}/);
  assert.match(html, /#faq\{padding-top:24px;padding-bottom:12px\}/);
  assert.match(html, /#faq\{padding-top:18px;padding-bottom:8px\}/);
  assert.match(html, /\.contact-mail h2\{margin:0;font-size:21px/);
  assert.match(html, /\.contact-mail h2\{font-size:18px\}/);
  assert.match(html, /\.faq-wrap \.faq-intro h2\{font-size:21px\}/);
  assert.match(html, /\.faq-wrap \.faq-intro h2\{font-size:18px\}/);
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(html, /formRect\.top>innerHeight/);
  assert.match(html, /calculatorVisible/);
  assert.match(html, /overflow-x:hidden/);
  assert.match(html, /rel="icon"[^>]+sizes="16x16"[^>]+favicon-16\.png/);
  assert.match(html, /rel="icon"[^>]+sizes="32x32"[^>]+favicon-32\.png/);
  assert.match(html, /rel="apple-touch-icon"[^>]+apple-touch-icon\.png/);
});

test('Meta landing publishes complete Open Graph, Twitter, and app-icon metadata', async () => {
  assert.match(html, /property="og:type" content="website"/);
  assert.match(html, /property="og:locale" content="ko_KR"/);
  assert.match(html, /property="og:site_name" content="APPSILON OFFICIAL ADS"/);
  assert.match(html, /<title>Meta 광고비 카드 결제 비용·매체 리워드 무료 진단 \| APPSILON<\/title>/);
  assert.match(html, /name="description" content="Meta·Google 해외매체 카드결제 수수료로 최소 5\.4%가 낭비되는 구조와 매체별 리워드 적용 가능성을 확인하세요\."/);
  assert.match(html, /property="og:title" content="Meta 광고비 카드 결제 비용·매체 리워드 무료 진단 \| APPSILON"/);
  assert.match(html, /property="og:description" content="Meta·Google 해외매체 카드결제 수수료로 최소 5\.4%가 낭비되는 구조와 매체별 리워드 적용 가능성을 확인하세요\."/);
  assert.match(html, /property="og:image" content="https:\/\/ads\.appsilon\.co\.kr\/lp\/meta\/assets\/social\/og-meta-partner-20261218\.jpg\?v=20261218"/);
  assert.match(html, /property="og:image:width" content="800"/);
  assert.match(html, /property="og:image:height" content="418"/);
  assert.match(html, /property="og:image:alt" content="APPSILON Meta Business Partner · Meta Tech Partner"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /name="twitter:title" content="Meta 광고비 카드 결제 비용·매체 리워드 무료 진단 \| APPSILON"/);
  assert.match(html, /name="twitter:description" content="Meta·Google 해외매체 카드결제 수수료로 최소 5\.4%가 낭비되는 구조와 매체별 리워드 적용 가능성을 확인하세요\."/);
  assert.match(html, /<h1>Meta 해외매체 카드결제<span class="hero-loss">5\.4% 아끼고 보너스도 받으세요<\/span><\/h1>/);
  assert.doesNotMatch(html, /<p class="hero-proof-note">/);
  assert.doesNotMatch(html, /최대 8% 절감·보너스리워드 최대 10%는 별도 프로모션의 조건 충족 시 적용 가능 범위이며, 계약상 Meta 리워드 0\.5%~2\.7%와 별개입니다\. 실제 적용은 매체·계정·실적 구간과 계약 조건을 확인합니다\./);
  assert.match(html, /name="twitter:image" content="https:\/\/ads\.appsilon\.co\.kr\/lp\/meta\/assets\/social\/og-meta-partner-20261218\.jpg\?v=20261218"/);
  assert.match(html, /rel="manifest" href="\/lp\/meta\/assets\/site\.webmanifest"/);

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const asset of ['favicon-16', 'favicon-32', 'favicon-192', 'favicon-512', 'apple-touch-icon']) {
    const file = await readFile(new URL(`../lp/meta/assets/${asset}.png`, import.meta.url));
    assert.deepEqual(file.subarray(0, 8), pngSignature, `invalid favicon PNG ${asset}`);
    assert.ok(file.length > 500, `unexpectedly small favicon PNG ${asset}`);
  }

  for (const asset of ['og-2027-second-close', 'og-global-spend', 'og-invoice-transition', 'og-media-hub']) {
    const file = await readFile(new URL(`../lp/meta/assets/social/${asset}.jpg`, import.meta.url));
    assert.deepEqual(file.subarray(0, 2), Buffer.from([0xff, 0xd8]), `invalid OG JPEG ${asset}`);
    assert.ok(file.length > 80_000, `unexpectedly small OG JPEG ${asset}`);
  }

});

test('Meta landing excludes the expired second-close campaign banner from page content', () => {
  assert.doesNotMatch(html, /campaign-2027-second-close|cta-campaign-banner|campaign-banner-/);
});

test('Domestic elevator display media cards avoid unsupported market-rank claims', () => {
  const expectedDescriptions = new Map([
    ['KT TOWNBOARD', 'KT타운보드 아파트 엘리베이터 디스플레이 광고'],
    ['포커스미디어', '아파트 엘리베이터 디스플레이 광고'],
    ['MEDIAMEET', '아파트 엘리베이터 디스플레이 광고'],
  ]);
  for (const page of [html, bonusHtml]) {
    const cards = [...page.matchAll(/<article class="media-connection-card"[^>]*>[\s\S]*?<\/article>/g)].map(match => match[0]);
    for (const [media, description] of expectedDescriptions) {
      const card = cards.find(candidate => candidate.includes(`data-media="${media}"`)) || '';
      assert.match(card, new RegExp(`<strong>${description}<\/strong>`), `missing customer-facing description for ${media}`);
      assert.match(card, /<span>조건부 캐시백 \+ 리워드 보너스 · 상담 시 안내<\/span>/);
      assert.doesNotMatch(card, /국내 [123]위|엘레베이터/);
    }
  }
});

test('Social previews use flat editorial source art instead of generated 3D backgrounds', async () => {
  const sources = ['og-global-spend', 'og-invoice-transition', 'og-media-hub'];
  for (const asset of sources) {
    const svg = await readFile(new URL(`../lp/meta/assets/social/source/${asset}.svg`, import.meta.url), 'utf8');
    assert.match(svg, /<svg\b[^>]*width="1200"[^>]*height="630"/);
    assert.doesNotMatch(svg, /\.webp|linearGradient|radialGradient|filter=|feDropShadow/i, `${asset} contains generated or glossy effects`);
    assert.match(svg, /appsilon-(?:symbol|white-wordmark-v1)\.png/);
    assert.ok((svg.match(/media-cutout-v1\//g) || []).length >= 3, `${asset} needs at least three prominent media logos`);
    assert.doesNotMatch(svg, /font-size="(?:1[0-9]|2[0-1])"/, `${asset} contains copy too small for a shared-card thumbnail`);
    assert.ok((svg.match(/<text\b/g) || []).length <= 4, `${asset} contains too many text elements for a shared-card thumbnail`);
  }
  const mediaSource = await readFile(new URL('../lp/meta/assets/social/source/og-media-hub.svg', import.meta.url), 'utf8');
  for (const asset of ['meta.png', 'google.png', 'tiktok.png']) {
    assert.ok(mediaSource.includes(`media-cutout-v1/${asset}`), `missing first-party media logo ${asset}`);
  }
  assert.match(mediaSource, /media-cutout-v1\/danggeun\.png/, 'missing supplied Danggeun logo');

  const primarySource = await readFile(new URL('../lp/meta/assets/social/source/og-global-spend.svg', import.meta.url), 'utf8');
  for (const asset of ['meta.png', 'google.png', 'naver.png', 'kakao.png', 'tiktok.png', 'toss-ads.png', 'danggeun.png']) {
    assert.ok(primarySource.includes(`${asset === 'toss-ads.png' ? 'supplied-v8' : 'media-cutout-v1'}/${asset}`), `primary OG missing media logo ${asset}`);
  }
  assert.equal((primarySource.match(/(?:media-cutout-v1|supplied-v8)\//g) || []).length, 17, 'sixteen platforms with adjacent X and Twitter artwork');
  for (const key of ['toss-ads', 'youtube', 'x-ads', 'twitter-ads', 'linkedin', 'reddit']) assert.ok(primarySource.includes(`supplied-v8/${key}.png`));
  assert.doesNotMatch(primarySource, /<rect[^>]+fill="#ffffff"/, 'primary OG media logos must float without white card backgrounds');
  assert.match(primarySource, /공식대행사 계정/);
  assert.match(primarySource, /광고비 절감 \+ 매체별 보너스/);
  assert.match(primarySource, /Toss Ads 월 최대/);
  assert.match(primarySource, />17%<\/tspan>/);
  assert.match(primarySource, /NAVER·Kakao 15% · 당근 12% · TikTok 9%/);
  assert.doesNotMatch(primarySource, /월 최대 17% 할인/);
});

test('Partner invoice payment stability lists prepaid and conditional postpaid options', () => {
  assert.match(html, /결제 안정성<\/span><div class="bad">한도 초과·결제 거절 위험<\/div><div class="good">충전식, 조건부 후불<\/div>/);
});

test('Meta landing uses natural scrolling, calm reveal motion, and a right-edge vertical progress line', () => {
  assert.equal((html.match(/class="snap-section/g) || []).length, 9);
  assert.match(html, /class="page-progress"/);
  assert.match(html, /\.page-progress\{position:fixed;[^}]*inset:0 0 0 auto;[^}]*width:3px;[^}]*height:100dvh/);
  assert.match(html, /\.page-progress>span\{[^}]*transform:scaleY\(0\);[^}]*transform-origin:top/);
  assert.match(html, /pageProgress\.style\.transform=`scaleY\(\$\{progress\}\)`/);
  assert.doesNotMatch(html, /pageProgress\.style\.width/);
  assert.match(html, /scroll-snap-type:none/);
  assert.match(html, /revealObserver/);
  assert.match(html, /updatePageProgress/);
  assert.doesNotMatch(html, /class="section-rail"/);
  assert.doesNotMatch(html, /addEventListener\('wheel'/);
  assert.doesNotMatch(html, /wheelLock=true/);
});

test('Meta landing uses the reference-aligned pitch and a working savings calculator', () => {
  assert.match(html, /class="hero-savings-card"/);
  const heroSection = html.match(/<header class="snap-section hero"[\s\S]*?<\/header>/)?.[0] || '';
  assert.match(heroSection, /class="hero-media-marquee media-marquee" data-mono-slider/);
  assert.equal((heroSection.match(/class="media-marquee-loop"/g) || []).length, 2);
  assert.equal((heroSection.match(/class="media-marquee-cell"/g) || []).length, 16);
  for (const brand of ['meta', 'google', 'tiktok', 'naver', 'kakao', 'toss-ads', 'youtube', 'linkedin']) {
    assert.equal(heroSection.split(`src="/logos/mono-v1/${brand}.png"`).length - 1, 2, `missing hero mono asset ${brand}`);
  }
  assert.doesNotMatch(heroSection, /media-slider-v2|supplied-v8/);
  assert.doesNotMatch(heroSection, /hero-media-strip/);
  assert.match(html, /해외매체 광고비 절감/);
  assert.match(html, /<span role="button" tabindex="0" data-media-jump="domestic">국내 매체 보너스<\/span>/);
  assert.match(html, /id="budget-range"[^>]*min="10000000"[^>]*max="500000000"/);
  assert.match(html, /<p class="hero-savings-rate-main"><span>예상 최대 절감액<\/span><strong>10\.7%<\/strong><\/p>/);
  assert.doesNotMatch(html, /id="bonus-result"|id="fee-result"|해외 결제 수수료 절감 \(연\)/);
  assert.doesNotMatch(html, /hero-savings-inquiry|리테인 보너스 N%|Meta 리워드 프로그램 3~10%/);
  assert.match(experimentJs, /카드로 내면 얼마나 더 나가나요\? ›/);
  assert.match(html, /class="hero-card-cta" href="#apply"/);
  assert.match(html, /\.hero-grid\{grid-template-columns:minmax\(0,1\.02fr\) minmax\(420px,\.82fr\)/);
  assert.match(html, /\.hero-savings-card\{[^}]*border-radius:25px[^}]*background:#fff/);
  assert.doesNotMatch(html, /<video/);
  assert.doesNotMatch(html, /operations-hero-v1\.(?:mp4|jpg)/);
  assert.doesNotMatch(html, /hero-video-frame|visual-rate-card|cardFloat|visualGlow/);
  assert.match(html, /class="payment-flow"/);
  assert.equal((html.match(/class="flow-node"/g) || []).length, 3);
  for (const asset of ['payment-card-live1-v1.png', 'payment-invoice-live1-v1.png', 'payment-operations-live1-v1.png']) {
    assert.ok(html.includes(`/lp/meta/assets/${asset}`), `missing payment-flow cutout ${asset}`);
  }
  assert.match(html, /@keyframes flowMove/);
  for (const cta of ['cta-hero-structure', 'cta-sticky-diagnosis']) {
    assert.match(html, new RegExp(`id="${cta}"`));
  }
  assert.equal((html.match(/data-cta-position=/g) || []).length, 3);
  assert.match(heroSection, /class="hero-appsilon-logo" src="\.\.\/\.\.\/logos\/appsilon-white-wordmark-v1\.png" alt="APPSILON"/);
  assert.doesNotMatch(heroSection, /Meta 공식 파트너 광고계정 무료 진단|class="eyebrow"/);
  for (const label of ['3,000만 원', '5,000만 원', '1억 원', '3억 원']) assert.ok(heroSection.includes(label), `missing quick budget label ${label}`);
  assert.match(html, /\.hero-calculator-tabs span\{font-size:14px\}/);
});

test('Meta landing keeps a visual credit-card receipt example', () => {
  assert.match(html, /data-receipt-example/);
  assert.match(html, /<div class="money-rain" id="money-rain-receipt" aria-hidden="true"><\/div>/);
  assert.match(html, /\.receipt-stage>\.wrap\{position:relative;z-index:1\}/);
  assert.match(html, /prefers-reduced-motion:reduce\)\{\.money-rain\{display:none\}\.gap-circle path\{stroke-dashoffset:0\}\}/);
  assert.match(html, /<span class="gap-circle-wrap"><strong>₩54,000<\/strong><svg class="gap-circle" viewBox="0 0 240 86" aria-hidden="true" focusable="false">(?:<path d="[^"]+" pathLength="100"\/>){3}<\/svg><\/span>/);
  assert.match(html, /\.gap-circle\.is-drawn path:nth-child\(2\)\{transition:stroke-dashoffset \.5s ease 1\.15s\}/);
  assert.match(html, /\.gap-circle\.is-drawn path:nth-child\(3\)\{transition:stroke-dashoffset \.45s ease 1\.5s\}/);
  assert.match(html, /\.gap-circle path\{fill:none;stroke:#e02222;[^}]*stroke-dasharray:100 100;stroke-dashoffset:100\}/);
  assert.match(html, /\.gap-circle\.is-drawn path\{transition:stroke-dashoffset 1\.2s/);
  assert.match(html, /gapObserver\.observe\(document\.querySelector\('\.receipt-partner-gap'\)\)/);
  assert.match(html, /const moneyEmojis=\['💰','💵','💲','💶','💸','🪙'\]/);
  assert.match(html, /moneyObserver\.observe\(document\.getElementById\('calculator'\)\)/);
  assert.match(html, /Meta, Google 해외매체 광고비 결제내역/);
  assert.match(html, /해외매체 카드결제 = <em>5\.4~8\.0% 손실<\/em>/);
  assert.match(html, /카드\/신용카드 광고비 해외결제 비용 구성 예시/);
  assert.doesNotMatch(html, /data-receipt-dcc|DCC 원화결제 비용 시뮬레이션|DCC 적용 가정 8%|₩108,000,000/);
  assert.match(html, /card-statement-wrap/);
  assert.match(html, /해외매체 광고비 <span>100만 원<\/span> 카드 청구내역서/);
  assert.match(html, /실제 카드사 청구 금액/);
  assert.match(html, /해외 광고비 카드 이용 명세/);
  assert.doesNotMatch(html, /MONTHLY CARD STATEMENT/);
  assert.doesNotMatch(html, /청구 기준일/);
  assert.doesNotMatch(html, /이용기간 2026\.11\.01/);
  assert.match(html, /3792-20\*\*-\*\*\*\*-\*\*021/);
  for (const network of ['visa.svg', 'mastercard.svg', 'unionpay.svg', 'amex.svg']) {
    assert.ok(html.includes(`../../logos/${network}`), `missing card network ${network}`);
  }
  assert.match(html, /\.receipt-stage \.receipt\{[^}]*-webkit-mask:radial-gradient/);
  assert.match(html, /100만 원 결제 시 최저 수수료/);
  assert.match(html, /100만 원 결제 기준 최저 수수료 가정 예시\(삼성카드 VISA 일반·DCC 3%·환율 스프레드 1.1%·국내 카드사 0.2%\)이며, 실제 카드 청구 금액은 카드사·결제 통화·환율 및 DCC 적용 여부에 따라 달라질 수 있습니다\./);
  assert.doesNotMatch(html, /카드 결제 추가 비용<\/span><strong>월 ₩5,400,000/);
  assert.doesNotMatch(html, /월 ₩5,400,000|연간 ₩64,800,000/);
  assert.match(html, /\.receipt-network-logos img,\.receipt-network-logos img\[alt="American Express"\]\{[^}]*height:20px[^}]*background:transparent[^}]*mix-blend-mode:normal/);
  assert.equal((html.match(/data-countup="/g) || []).length, 5);
  assert.match(html, /매체비 결제 시 KRW → USD <b>DCC 수수료 3% \(최저\)<\/b>/);
  assert.match(html, /카드사 청구 시 USD → KRW 환전 수수료 <b>1\.1% \(최저\)<\/b>/);
  assert.match(html, /국내 카드사 수수료 <b>0\.2~0\.5% \(0\.2% 적용\)<\/b>/);
  assert.match(html, /카드 브랜드 수수료 <b>VISA 1\.1% \(최저\)<\/b>/);
  assert.match(html, /data-countup="30000" data-prefix="\+₩"/);
  assert.match(html, /data-countup="11000" data-prefix="\+₩"/);
  assert.match(html, /data-countup="2000" data-prefix="\+₩"/);
  assert.match(html, /data-countup="1054000" data-prefix="₩"/);
  assert.doesNotMatch(html, /원화결제·재환전 마진|기타 해외 이용 비용|국제브랜드 수수료/);
  assert.match(html, /function animateCountup\(element\)/);
  assert.match(html, /element\.classList\.add\('is-counting'\)/);
  assert.match(html, /const duration=1600/);
  assert.match(html, /index\*420/);
  assert.match(html, /if\(reducedMotion\)\{renderCountupValue\(element,target\)/);
  assert.match(html, /\.receipt-network-logos\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(html, /\.js \.receipt-row \[data-countup\]\.is-counting\{opacity:1;transform:none\}/);
  assert.match(html, /\.js \.receipt-row \[data-countup\]\{opacity:0;transform:translateY\(16px\)/);
  assert.match(html, /\.receipt-row\.total\{padding:14px 16px\}/);
});

test('Meta receipt rows reconcile to their disclosed totals on both A/B pages', () => {
  const disclosure = '100만 원 결제 기준 최저 수수료 가정 예시\(삼성카드 VISA 일반·DCC 3%·환율 스프레드 1.1%·국내 카드사 0.2%\)이며, 실제 카드 청구 금액은 카드사·결제 통화·환율 및 DCC 적용 여부에 따라 달라질 수 있습니다.';
  for (const page of [html, bonusHtml]) {
    const receipt = page.match(/<article class="receipt" data-receipt-example[\s\S]*?<\/article>/)?.[0] || '';
    const lossRows = [...receipt.matchAll(/<div class="receipt-row loss">[\s\S]*?data-countup="([0-9]+)"/g)].map(match => Number(match[1]));
    assert.deepEqual(lossRows, [30000, 11000, 2000, 11000]);
    assert.equal(lossRows.reduce((sum, value) => sum + value, 0), 54000);
    const approvedAmount = Number(receipt.match(/Meta 광고비 승인 금액<\/span><strong>₩([0-9,]+)/)?.[1].replaceAll(',', ''));
    const totalAmount = Number(receipt.match(/class="receipt-row total"[\s\S]*?data-countup="([0-9]+)"/)?.[1]);
    assert.equal(approvedAmount + 54000, totalAmount);
    assert.equal(totalAmount, 1054000);
    assert.match(receipt, /100만 원 결제 시 최저 수수료/);
    assert.doesNotMatch(page, /<article class="receipt receipt-dcc" data-receipt-dcc|DCC 원화결제 비용 시뮬레이션|DCC 적용 가정 8%|₩108,000,000/);
    assert.ok(page.includes(disclosure));
  }
});

test('Meta landing opens a detailed fee breakdown from the receipt screen', () => {
  for (const page of [html, bonusHtml]) {
    assert.match(page, /id="receipt-detail-open"[^>]*aria-haspopup="dialog"[^>]*aria-controls="fee-detail-dialog"/);
    assert.match(page, /<dialog class="fee-detail-dialog" id="fee-detail-dialog"/);
    assert.match(page, /해외 광고플랫폼, 100만원 결제 시 <em>5~10만원<\/em> 추가 수수료 발생/);
    assert.match(page, /Meta, Google에 광고비 100만 원 결제 시 수수료 발생 예시/);
    assert.match(page, /결제방식별 최종 청구액/);
    assert.match(page, /인보이스 결제/);
    assert.match(page, /사용료 0원/);
    assert.match(page, /금융감독원 금융상품 한눈에/);
    assert.match(page, /\/assets\/meta-fee-detail\.css\?v=20261220-2/);
    assert.match(page, /\/assets\/meta-fee-detail\.js\?v=20261220-1/);
  }
});

test('Meta A/B pages preserve the same customer evidence inside their route-specific structure', () => {
  const testimonialSections = [html, bonusHtml].map(page => page.match(/<section class="snap-section testimonial-section" id="testimonials"[\s\S]*?<\/section>/)?.[0] || '');
  const contentOnly = section => section.replace(/^<section[^>]+>/, '');
  assert.equal(contentOnly(testimonialSections[0]), contentOnly(testimonialSections[1]));
  for (const page of [html, bonusHtml]) assert.match(page, /\/assets\/meta-experiment\.css\?v=20261223-2/);
  for (const page of [rootHtml, html, bonusHtml]) assert.doesNotMatch(page, />S광고대행사</);
  for (const section of testimonialSections) {
    assert.equal((section.match(/class="testimonial-card"/g) || []).length, 3);
    assert.match(section, /class="testimonial-grid" role="list" aria-label="3년 이상 고객사 사용기"/);
    assert.equal((section.match(/role="listitem"/g) || []).length, 3);
    assert.match(section, /<div class="section-head"><h2>3년 이상 고객사 사용기<\/h2><\/div>/);
    assert.doesNotMatch(section, /인보이스 계정, 고객사는 이렇게 체감했습니다|결제 비용 절감부터 운영 효율, 장기 지원까지 실제 이용 고객의 경험입니다/);
    assert.match(section, /<h3>결제 비용 절감<\/h3><div class="testimonial-badges"><span>대행<\/span><span>인보이스<\/span><\/div>/);
    assert.match(section, /<h3>광고비용 개선<\/h3><div class="testimonial-badges"><span>인보이스<\/span><span>최적화<\/span><\/div>/);
    assert.match(section, /<h3>장기 보너스 전문 지원<\/h3><div class="testimonial-badges"><span>인보이스<\/span><span>리워드<\/span><\/div>/);
    assert.equal((section.match(/class="testimonial-badges"/g) || []).length, 3);
    assert.equal((section.match(/class="testimonial-avatar"/g) || []).length, 3);
    assert.equal((section.match(/alt="" width="44" height="44" loading="lazy" decoding="async"/g) || []).length, 3);
    assert.match(section, /src="\/lp\/meta\/assets\/testimonial-avatar-webtoon-v2\.png"/);
    assert.match(section, /src="\/lp\/meta\/assets\/testimonial-avatar-entertainment-v2\.png"/);
    assert.match(section, /src="\/lp\/meta\/assets\/testimonial-avatar-agency-v2\.png"/);
    assert.match(section, /해외카드로만 광고비를 결제할 때는 매달 빠져나가는 수수료가 부담이었어요\./);
    assert.match(section, /인보이스로 바꾼 뒤 결제 부대비용이 월 약 6% 줄어서/);
    assert.match(section, /같은 고민이 있는 지인들에게도 추천하고 있습니다\./);
    assert.match(section, /class="testimonial-metric">월 1,500만 원\+ 절감<\/span>/);
    assert.match(section, /매월 광고비를 3억 원 이상 집행하는데/);
    assert.match(section, /해외카드 결제로 나가던 비용을 매달 1,500만 원 이상 아끼고 있어요\./);
    assert.match(section, /CPM이 이전 카드 계정 대비 약 12% 낮아졌습니다\./);
    assert.match(section, /3년째 이용하면서 가장 만족한 점은 필요할 때 Meta 운영 경험이 있는 담당자에게 도움을 받을 수 있다는 거예요\./);
    assert.match(section, /조건에 맞는 리워드까지 함께 챙길 수 있어 저희 고객사에도 계속 권하고 있습니다\./);
    assert.match(section, /L웹툰 회사[\s\S]*J 마케팅팀장/);
    assert.match(section, /P엔터테인먼트 회사[\s\S]*M 대표/);
    assert.match(section, /이커머스 전문 S대행사[\s\S]*J 대표/);
    assert.match(section, /<p class="testimonial-proof">당사에 신뢰와 응원을 담아 소중한 후기를 작성해주신 모든 분께 감사드립니다\. APPSILON 임직원 일동<\/p>/);
    assert.doesNotMatch(section, /당사 광고대행 고객사 인보이스 전환율|<strong>100%<\/strong>/);
    assert.doesNotMatch(section, /고객별 결과는 업종·예산·집행 시기·운영 조건에 따라 달라질 수 있습니다\./);
    assert.doesNotMatch(section, /선택지가 없어 해외카드로만 결제했는데|CPM 약 12% 개선<\/span>|전환 2개월 후 CPM이|벌써 3년째 이용 중입니다|조건에 맞는 보너스까지 함께 받을 수 있어 당사 고객사에도 권장|업계 제인|계정 신뢰도 티어/);
  }
  assert.match(experimentCss, /\.testimonial-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(experimentCss, /\.testimonial-section \.section-head p\.testimonial-intro\{[^}]*font-size:14px[^}]*font-weight:400[^}]*word-break:keep-all/);
  assert.match(experimentCss, /\.testimonial-section \.section-head p\.testimonial-intro\{margin-top:6px;font-size:12px;font-weight:400/);
  assert.match(experimentCss, /@media\(max-width:760px\)\{\.testimonial-grid\{grid-template-columns:1fr/);
  assert.match(experimentCss, /\.testimonial-badges span\{[^}]*border-radius:999px/);
  assert.match(experimentCss, /\.testimonial-card blockquote\{[^}]*font-weight:400/);
  for (const page of [html, bonusHtml]) assert.match(page, /class="testimonial-card" data-tone="navy" role="listitem"><div class="testimonial-benefit"><div class="testimonial-benefit-copy"><h3>광고비용 개선<\/h3>/);
  assert.match(experimentCss, /\.testimonial-card\[data-tone="navy"\]\{[^}]*background:linear-gradient/);
  assert.match(experimentCss, /\.testimonial-avatar\{width:44px;height:44px;flex:0 0 44px;[^}]*border-radius:50%;background:transparent;[^}]*object-fit:cover/);
  assert.match(experimentCss, /\.testimonial-company\{[^}]*min-width:0[^}]*word-break:keep-all/);
  assert.match(experimentCss, /\.testimonial-proof\{max-width:760px;margin:18px auto 0;color:#64748b;font-size:12px;font-weight:450;line-height:1\.7;text-align:center;letter-spacing:-\.01em;word-break:keep-all\}/);
  assert.doesNotMatch(experimentCss, /\.testimonial-proof\{[^}]*(?:padding|border|background|border-radius)/);
  assert.doesNotMatch(experimentCss, /\.testimonial-proof strong/);
});

function decodeRgbaPng(file) {
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const chunks = [];
  for (let offset = 8; offset < file.length;) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') chunks.push(file.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const filtered = inflateSync(Buffer.concat(chunks));
  const bytesPerPixel = 4;
  const stride = width * bytesPerPixel;
  const pixels = Buffer.alloc(stride * height);
  let sourceOffset = 0;
  const paeth = (left, up, upperLeft) => {
    const prediction = left + up - upperLeft;
    const leftDistance = Math.abs(prediction - left);
    const upDistance = Math.abs(prediction - up);
    const upperLeftDistance = Math.abs(prediction - upperLeft);
    if (leftDistance <= upDistance && leftDistance <= upperLeftDistance) return left;
    return upDistance <= upperLeftDistance ? up : upperLeft;
  };
  for (let y = 0; y < height; y += 1) {
    const filter = filtered[sourceOffset];
    sourceOffset += 1;
    for (let x = 0; x < stride; x += 1) {
      const raw = filtered[sourceOffset];
      sourceOffset += 1;
      const left = x >= bytesPerPixel ? pixels[(y * stride) + x - bytesPerPixel] : 0;
      const up = y > 0 ? pixels[((y - 1) * stride) + x] : 0;
      const upperLeft = y > 0 && x >= bytesPerPixel
        ? pixels[((y - 1) * stride) + x - bytesPerPixel]
        : 0;
      const predictor = filter === 0 ? 0
        : filter === 1 ? left
          : filter === 2 ? up
            : filter === 3 ? Math.floor((left + up) / 2)
              : filter === 4 ? paeth(left, up, upperLeft)
                : -1;
      assert.notEqual(predictor, -1, `unsupported PNG filter ${filter}`);
      pixels[(y * stride) + x] = (raw + predictor) & 0xff;
    }
  }
  return { width, height, pixels, stride };
}

test('Customer testimonial avatars are normalized transparent PNG files', async () => {
  const assets = ['webtoon', 'entertainment', 'agency'];
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const asset of assets) {
    const file = await readFile(new URL(`../lp/meta/assets/testimonial-avatar-${asset}-v2.png`, import.meta.url));
    assert.deepEqual(file.subarray(0, 8), pngSignature, `invalid testimonial avatar PNG for ${asset}`);
    assert.equal(file[25], 6, `testimonial avatar must retain RGBA transparency for ${asset}`);
    const { width, height, pixels, stride } = decodeRgbaPng(file);
    assert.equal(width, 256, `testimonial avatar width must be normalized for ${asset}`);
    assert.equal(height, 256, `testimonial avatar height must be normalized for ${asset}`);
    const alpha = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) alpha.push(pixels[(y * stride) + (x * 4) + 3]);
    }
    assert.equal(Math.min(...alpha), 0, `testimonial avatar must include a transparent cutout for ${asset}`);
    assert.equal(Math.max(...alpha), 255, `testimonial avatar must retain an opaque character for ${asset}`);
    assert.ok(
      Array.from({ length: width }, (_, x) => pixels[(x * 4) + 3]).every((value) => value === 0),
      `testimonial avatar top edge must be fully transparent for ${asset}`,
    );
  }
});

test('Meta landing renders the complete media list with image assets', () => {
  const mediaSection = html.match(/<section class="snap-section" id="media"[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((mediaSection.match(/class="media-logo(?: has-wordmark)?"/g) || []).length, 21);
  assert.equal((mediaSection.match(/class="media-benefit"/g) || []).length, 21);
  assert.equal((mediaSection.match(/매체별 적용 가능 여부 상담/g) || []).length, 21);
  assert.doesNotMatch(mediaSection, /계약 별표 2·3 확인/);
  assert.doesNotMatch(mediaSection, /보너스 4~7%|최대 15%|최대 12%|보너스 <b>3%|보너스 <b>2%/);
  for (const [wordmark, asset] of [
    ['LinkedIn Ads', '/logos/supplied-v8/linkedin.png'],
    ['Snapchat Ads', '/logos/supplied-v8/snapchat.png'],
    ['Reddit Ads', '/logos/supplied-v8/reddit.png'],
    ['Apple Search Ads', 'apple.svg']
  ]) {
    assert.match(mediaSection, new RegExp(`aria-label="${wordmark}"`));
    assert.ok(mediaSection.includes(asset.startsWith('/') ? asset : `../../logos/${asset}`), `missing original logo ${asset}`);
  }
  assert.doesNotMatch(mediaSection, /Meta Badged Marketing Partner/);
  assert.doesNotMatch(mediaSection, /appsilon\.png|앱실론코퍼레이션/);
  assert.doesNotMatch(html, /id="operator"/);
  assert.doesNotMatch(mediaSection, /text-logo/);
  const normalizedAssets = ['meta', 'google', 'tiktok', 'naver', 'kakao', 'danggeun', 'pinterest', 'line', 'amazon', 'yahoo', 'kt-townboard', 'unity-ads'];
  for (const asset of normalizedAssets) {
    assert.ok(mediaSection.includes(`../../logos/media-cutout-v1/${asset}.png`), `missing normalized asset ${asset}`);
  }
  for (const asset of ['focus-media', 'mediameet']) {
    assert.ok(mediaSection.includes(`/logos/media-cutout-v2/${asset}.png`), `missing CEO-supplied asset ${asset}`);
    assert.ok(!mediaSection.includes(`media-cutout-v1/${asset}.png`), `stale ${asset} artwork`);
  }
  assert.ok(mediaSection.includes('/logos/supplied-v8/toss-ads.png'), 'missing user-supplied transparent Toss wordmark');
  assert.doesNotMatch(mediaSection, /class="(?:compact|tall)"|line\.jpg/);
  assert.match(html, /\.media-logo-grid\{[^}]*grid-template-columns:repeat\(4,1fr\)/);
  assert.match(html, /@media\(max-width:640px\)\{[\s\S]*?\.media-logo-grid\{grid-template-columns:repeat\(3,1fr\)/);
  assert.match(html, /\.media-logo>img\{[^}]*width:auto[^}]*height:26px[^}]*background:transparent[^}]*mix-blend-mode:normal/);
  assert.match(html, /img\[alt="Meta"\]\{--logo-h:21px\}/);
  assert.match(html, /img\[alt="NAVER"\]\{--logo-h:20px\}/);
  assert.match(html, /\.media-brand-lockup img\{width:26px;height:26px[^}]*background:transparent[^}]*mix-blend-mode:normal/);
  assert.match(html, /@media\(max-width:640px\)\{[\s\S]*?\.media-logo>img\{height:18px\}[\s\S]*?\.media-brand-lockup img\{width:18px;height:18px\}/);
  assert.match(html, /media-logo:has\(img\[alt="KT TOWNBOARD"\]\)\{grid-column:span 2\}/);
});

test('Meta landing keeps the marquee motion contract with scoped versioned artwork', () => {
  const mediaSection = html.match(/<section class="snap-section" id="media"[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((mediaSection.match(/class="media-marquee-loop"/g) || []).length, 2);
  assert.equal((mediaSection.match(/class="media-marquee-cell"/g) || []).length, 16);
  assert.equal((mediaSection.match(/class="media-marquee-lockup"/g) || []).length, 4);
  for (const [brand, extension] of [['meta', 'png'], ['google', 'png'], ['tiktok', 'png'], ['naver', 'png'], ['kakao', 'svg']]) {
    assert.ok(mediaSection.includes(`/lp/meta/assets/media-slider-v2/${brand}-tight-v2.${extension}`), `missing scoped marquee asset ${brand}`);
  }
  assert.match(html, /@keyframes mediaMarqueeSlide/);
  assert.match(html, /\.media-marquee-track\{[^}]*animation:mediaMarqueeSlide 24s linear infinite/);
  assert.match(html, /prefers-reduced-motion:reduce[\s\S]*?\.media-marquee-track\{animation:none\}/);
});

test('Meta media sliders retain unaffected alpha-tight artwork and marquee structure', async () => {
  const expected = new Map([
    ['meta', [600, 121]],
    ['google', [600, 200]],
    ['tiktok', [600, 175]],
    ['naver', [600, 115]],
  ]);
  for (const [brand, [expectedWidth, expectedHeight]] of expected) {
    const asset = `${brand}-tight-v2.png`;
    assert.equal((html.match(new RegExp(`/lp/meta/assets/media-slider-v2/${asset}`, 'g')) || []).length, 2, `legacy light-section slider loops must use ${brand}`);
    assert.equal((html.match(new RegExp(`/lp/meta/assets/media-gray-v1/${brand}\.png`, 'g')) || []).length, 2, `media-benefits marquee loops must use gray ${brand}`);
    const file = await readFile(new URL(`../lp/meta/assets/media-slider-v2/${asset}`, import.meta.url));
    assert.equal(file[25], 6, `${brand} slider logo must be RGBA`);
    const { width, height, pixels, stride } = decodeRgbaPng(file);
    assert.deepEqual([width, height], [expectedWidth, expectedHeight], `${brand} tight bounds changed`);
    let minAlpha = 255;
    let maxAlpha = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = pixels[(y * stride) + (x * 4) + 3];
        minAlpha = Math.min(minAlpha, alpha);
        maxAlpha = Math.max(maxAlpha, alpha);
      }
    }
    assert.equal(minAlpha, 0, `${brand} slider logo needs transparent pixels`);
    assert.equal(maxAlpha, 255, `${brand} slider logo needs opaque artwork`);
  }
  const kakaoAsset = 'kakao-tight-v2.svg';
  assert.equal((html.match(new RegExp(`/lp/meta/assets/media-slider-v2/${kakaoAsset}`, 'g')) || []).length, 2);
  assert.equal((html.match(new RegExp('/lp/meta/assets/media-gray-v1/kakao\\.svg', 'g')) || []).length, 2);
  const kakaoSvg = await readFile(new URL(`../lp/meta/assets/media-slider-v2/${kakaoAsset}`, import.meta.url), 'utf8');
  assert.match(kakaoSvg, /viewBox="0\.3092028 0\.2218 23\.6083902 7\.2201999"/);
  assert.match(kakaoSvg, /<path/);
  assert.doesNotMatch(kakaoSvg, /<text/);
  assert.match(html, /\.media-marquee-loop\{gap:42px;padding-right:42px\}/);
  assert.match(html, /\.media-marquee-cell\{[^}]*width:max-content!important[^}]*background:transparent/);
  assert.match(html, /\.media-marquee-cell img\{[^}]*width:auto!important[^}]*background:transparent[^}]*mix-blend-mode:normal/);
  assert.doesNotMatch(html, /const sliderLogos=/);
  for (const routeHtml of [html, bonusHtml]) {
    assert.match(routeHtml, /id="media-marquee-color-height-v1"/);
    assert.match(routeHtml, /\.media-marquee-cell img,[\s\S]*?height:22px!important[\s\S]*?filter:none!important/);
    assert.match(routeHtml, /\.media-marquee-cell\{display:flex!important;align-items:center;justify-content:center;width:max-content!important;height:32px!important;padding:0!important\}/);
    assert.match(routeHtml, /\.hero-media-marquee\{padding:0;border:0;border-radius:0;background:transparent;box-shadow:none\}/);
    assert.match(routeHtml, /\.hero-media-marquee::before,\.hero-media-marquee::after\{content:none\}/);
    assert.doesNotMatch(routeHtml, /\.hero-media-marquee(?:::before|::after)?\{[^}]*(?:background:#fff|background:linear-gradient|mask-image:none)/);
    assert.match(routeHtml, /\.media-marquee\{[^}]*mask-image:linear-gradient/);
    if (routeHtml === html) assert.match(routeHtml, /\.media-marquee-cell\[data-brand="kakao"\] img\{filter:drop-shadow/);
    else assert.doesNotMatch(routeHtml.match(/<style id="media-marquee-color-height-v1">([\s\S]*?)<\/style>/)?.[1] || "", /drop-shadow/);
    const colorHeightStyle = routeHtml.match(/<style id="media-marquee-color-height-v1">([\s\S]*?)<\/style>/)?.[1] || '';
    assert.match(colorHeightStyle, /@media\(max-width:640px\)\{[\s\S]*?height:16px!important/);
    assert.doesNotMatch(colorHeightStyle, /grayscale|invert\(/);
  }
  for (const [brand, extension] of [['meta', 'png'], ['google', 'png'], ['tiktok', 'png'], ['naver', 'png'], ['kakao', 'svg']]) {
    assert.equal((bonusHtml.match(new RegExp(`/lp/metabonus/assets/media-gray-v1/${brand}[.]${extension}`, 'g')) || []).length, 4, `the two remaining metabonus marquee loops must use tight gray ${brand} artwork`);
  }
  assert.match(html, /\.media-marquee-transparent \.media-marquee \.media-marquee-cell img\{filter:brightness\(\.52\)!important\}/);
  assert.match(html, /@media\(max-width:640px\)\{[\s\S]*?\.media-marquee-loop\{gap:28px;padding-right:28px\}/);
  assert.doesNotMatch(rootHtml, /media-slider-v2/);
});

test('Meta landing preserves the requested decision content from the long-form reference', () => {
  for (const copy of [
    '제한·추가 심사 업종',
    '파트너 인보이스',
    '해외 결제 카드 수수료',
    '계약·정산 기준 확인',
    '매체별 적용 가능 혜택, 평일 기준 24시간 이내 확인',
    '기존 캠페인·데이터 유지 범위'
  ]) assert.ok(html.includes(copy), `missing reference content ${copy}`);
  assert.match(html, /\.benefit:nth-child\(1\)::before\{content:"01"\}/);
  assert.match(html, /\.benefit:nth-child\(3\)::before\{content:"03"\}/);
  for (const illustration of ['benefit-continuity-live1-v1.png', 'benefit-data-live1-v1.png', 'benefit-invoice-live1-v1.png']) {
    assert.ok(html.includes(`/lp/meta/assets/${illustration}`), `missing production-safe benefit illustration path ${illustration}`);
  }
  assert.doesNotMatch(html, /광고계정과 결제 방식만 바꾸고/);
  assert.match(html, /\.benefit-icon\{[^}]*background:transparent[^}]*box-shadow:none/);
  assert.equal((html.match(/class="benefit-copy"/g) || []).length, 3);
  assert.match(html, /\.js \.benefit\{[^}]*translate3d\(0,76px,0\)[^}]*scale\(\.96\)/);
  assert.match(html, /@keyframes benefitNumberPop/);
  assert.match(html, /\.js \.is-visible \.benefit:nth-child\(3\)\{transition-delay:\.64s\}/);
  assert.match(html, /prefers-reduced-motion:reduce[\s\S]*?\.js \.benefit,\.js \.is-visible \.benefit\{[^}]*opacity:1/);
});

test('Meta landing separates sections without slide-like accents, numbered kickers, or forced scroll interception', () => {
  assert.doesNotMatch(html, /counter-reset:landing-section|counter-increment:landing-section/);
  assert.doesNotMatch(html, /content:"0" counter\(landing-section\) "  \/  " attr\(data-section-label\)/);
  assert.doesNotMatch(html, /\.snap-section(?:\.is-visible)?:not\(\.hero\)::after/);
  assert.match(html, /#calculator,#case,#faq\{background:linear-gradient/);
  assert.doesNotMatch(html, /addEventListener\('wheel'/);
});

test('Meta landing uses one unified reference-style media connection card system', () => {
  const benefitSection = html.match(/<section class="snap-section section-soft media-unified" id="media-benefits"[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((benefitSection.match(/class="media-connection-card"/g) || []).length, 21);
  assert.equal((benefitSection.match(/class="media-request-button"/g) || []).length, 21);
  assert.equal((benefitSection.match(/>선택<\/button>/g) || []).length, 21);
  assert.equal((benefitSection.match(/class="channel-benefit-card"/g) || []).length, 0);
  assert.equal((benefitSection.match(/class="media-logo(?: has-wordmark)?"/g) || []).length, 0);
  for (const copy of ['인보이스 계정 발급', '인보이스로 변경 가능', '간단 승인으로 이용 가능', '신규계정 발급', '연결 가능']) {
    assert.ok(benefitSection.includes(copy), `missing benefit copy ${copy}`);
  }
  for (const duplicatedCopy of ['Meta 인보이스', 'Google Ads 인보이스', 'TikTok 인보이스', 'NAVER 간단', 'Kakao 간단', 'Toss Ads 간단', 'X(구 Twitter) 신규', 'LinkedIn 신규', 'Unity Ads 연결']) {
    assert.ok(!benefitSection.includes(duplicatedCopy), `duplicated media name remains: ${duplicatedCopy}`);
  }
  assert.doesNotMatch(benefitSection, /APPSILON 취급 광고 매체/);
  assert.doesNotMatch(benefitSection, /취급 매체 전체는 로고 슬라이더로/);
  assert.doesNotMatch(benefitSection, /channel-points|공식 파트너 계정 기반 운영|월 단위 세금계산서 정산/);
  assert.match(experimentCss, /#media\[hidden\],#case\[hidden\]/);
  assert.match(experimentJs, /\['media','case'\]/);
  assert.match(html, /\.media-marquee-shell\.media-marquee-transparent\{[^}]*width:100vw[^}]*background:transparent[^}]*box-shadow:none/);
  assert.match(html, /\.media-connection-card\{[^}]*grid-template-columns:124px minmax\(0,1fr\) 116px/);
  assert.match(html, /\.media-connection-logo img\{[^}]*height:28px[^}]*background:transparent[^}]*mix-blend-mode:normal/);
  assert.match(html, /\.media-connection-copy span\{font-size:13px;font-weight:400/);
  assert.match(html, /\.media-unified \.media-connection-copy span\{white-space:normal;text-overflow:clip;word-break:keep-all\}/);
  assert.match(html, /\.media-request-button\{[^}]*background:linear-gradient\(180deg,#1f6ed0 0%,#1459b4 100%\)[^}]*box-shadow:0 4px 0 #0b3f8e/);
  assert.match(html, /\.media-request-button:hover,\.media-request-button:focus-visible\{[^}]*background:linear-gradient\(180deg,#195fb8 0%,#0d468f 100%\)[^}]*color:#fff/);
  assert.match(html, /button\.textContent=added\?'선택됨':'선택'/);
  assert.match(html, /\.js \.media-connection-card\{opacity:0;transform:translate3d\(72px,0,0\);transition:opacity \.55s ease,transform \.72s cubic-bezier\(\.16,1,\.3,1\)/);
  assert.match(html, /\.js \.media-unified\.is-visible \.media-connection-card\.is-card-visible\{opacity:1;transform:none\}/);
  assert.match(html, /const delay=reducedMotion\?0:Math\.min\(index,7\)\*220;card\.style\.transitionDelay=delay\+'ms';card\.classList\.add\('is-card-visible'\)/);
  assert.match(html, /if\(event\.propertyName==='transform'\)\{card\.style\.transitionDelay='0ms'/);
  assert.doesNotMatch(html, /media-connection-card\{opacity:0;transform:translateY\(22px\)/);
  assert.match(html, /\.media-unified \.section-head\{margin-bottom:8px\}/);
  assert.match(html, /#media-benefits\.media-unified\{padding-top:28px;padding-bottom:38px\}/);
  assert.match(html, /#media-benefits\.media-unified \.section-head h2\{font-size:clamp\(28px,3vw,40px\)\}/);
  assert.match(html, /#media-benefits\.media-unified\{padding-top:24px\}#media-benefits\.media-unified \.section-head h2\{font-size:24px;line-height:1\.28/);
  assert.match(html, /\.receipt-stage-head h2,#media-benefits\.media-unified \.section-head h2\{font-size:21px\}/);
  assert.match(html, /@media\(max-width:760px\)[\s\S]*?\.media-connection-card\{[^}]*grid-template-columns:78px minmax\(0,1fr\) 88px/);
  assert.doesNotMatch(benefitSection, /ANONYMIZED CASE|₩500,800,030|5\.96%/);
  assert.doesNotMatch(benefitSection, /계약 별표 2·3 확인/);
  const descriptions = [...benefitSection.matchAll(/<div class="media-connection-copy"><strong>.*?<\/strong><span>(.*?)<\/span><\/div>/g)].map(match => match[1]);
  assert.equal(descriptions.length, 21);
  const expectedDescriptions = new Map([
    ['Meta', '5.4% 이상 절감 · 리워드 +최대 2.7% 추가'],
    ['Google Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['TikTok', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['NAVER', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
    ['Kakao', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
    ['Toss Ads', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
    ['당근', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
    ['X (구 Twitter)', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['LinkedIn Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['Pinterest', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['Snapchat Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['YouTube', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['LINE Ads', '계정 사용료 약 5%'],
    ['Amazon Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['Reddit Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['Apple Search Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['Yahoo DSP', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['KT TOWNBOARD', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
    ['포커스미디어', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
    ['Unity Ads', '5.4% 이상 절감 · 조건부 캐시백 + 리워드 보너스'],
    ['MEDIAMEET', '조건부 캐시백 + 리워드 보너스 · 상담 시 안내'],
  ]);
  for (const page of [html, bonusHtml]) {
    const section = page.match(/<section class="snap-section section-soft media-unified" id="media-benefits"[\s\S]*?<\/section>/)?.[0] || '';
    const cards = [...section.matchAll(/<article class="media-connection-card"[^>]*>[\s\S]*?<\/article>/g)].map(match => match[0]);
    assert.equal(cards.length, expectedDescriptions.size);
    for (const [media, description] of expectedDescriptions) {
      const card = cards.find(candidate => candidate.includes(`data-media="${media}"`)) || '';
      assert.match(card, new RegExp(`<span>${description.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\\/span>`), `wrong benefit description for ${media}`);
    }
    assert.doesNotMatch(section, /해외 카드 결제 대신 인보이스 정산 가능|계정 조건에 맞는|적용 가능 여부 안내|집행 조건 상담/);
  }
  assert.doesNotMatch(benefitSection, /카드결제→인보이스 손쉽게 변경|media-benefit-summary|해외매체 공통 혜택/);
  assert.doesNotMatch(benefitSection, /0\.5\s*[~～\-–]\s*2\.7|구간별 0\.5|리워드 5\.5~9\.5%|매체 (?:보너스|리베이트|할인).*?\d+(?:\.\d+)?%|보너스 최대 50%/);
  assert.doesNotMatch(benefitSection, /해외카드 결제 수수료 0원 \+ 리워드는 계약 시기 및 조건에 따라 달라집니다\.|LINE Ads는 대행사 보너스가 적용되지 않으며, 실제 혜택은 매체·계정·계약 조건에 따라 달라집니다\./);
  assert.doesNotMatch(descriptions.join('\n'), /국내 [123]위|계약 별표 2·3 확인/);
  assert.doesNotMatch(descriptions.join('\n'), /보너스 2%|보너스 3%|보너스 4~7%|리워드 최대 9%(?!\.)|매체 보너스 최대 15%|매체 보너스 최대 12%/);
});

test('Meta landing defers platform reward rates to consultation and avoids unsupported promises', () => {
  const caseSection = html.match(/<section class="snap-section section-soft" id="case"[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((caseSection.match(/<span>조건부 캐시백 \+ 리워드 보너스<\/span><strong>상담 시 안내<\/strong>/g) || []).length, 3);
  assert.match(caseSection, /alt="Meta"><span>Facebook · Instagram<\/span><\/div><div class="channel-total"><span>Meta 리워드 \(카드 절감에 추가\)<\/span><strong>\+최대 2\.7%<\/strong>/);
  assert.doesNotMatch(caseSection, /더블\+\+/);
  assert.doesNotMatch(caseSection, /0\.5%~2\.7%|5\.5%~9\.5%/);
  assert.match(caseSection, /매체가 APPSILON에 실제 지급한 금액/);
  assert.doesNotMatch(caseSection, /보너스 크레딧<\/small><strong>3%|월 단위 세금계산서 정산|캠페인 중단 없이/);
});

test('Meta landing groups the media catalog into swipeable mobile tabs', () => {
  for (const tab of ['popular', 'overseas', 'domestic']) {
    assert.match(html, new RegExp(`data-media-tab="${tab}"`));
  }
  for (const media of ['Meta', 'Google Ads', 'TikTok', 'NAVER', 'Kakao', 'Toss Ads', '당근', 'X (구 Twitter)']) {
    const escaped = media.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(html, new RegExp(`data-popular="1"[\\s\\S]*?data-media="${escaped}"`));
  }
  assert.match(html, /const pageSize=mobile\?5:visibleCards\.length/);
  assert.match(html, /catalogViewport\.addEventListener\('touchstart'/);
  assert.match(html, /catalogViewport\.addEventListener\('touchend'/);
  assert.match(html, /class="media-catalog-arrow media-catalog-prev"/);
  assert.match(html, /class="media-catalog-arrow media-catalog-next"/);
  assert.match(html, /@media\(max-width:760px\)[\s\S]*?\.media-catalog-page\{[^}]*grid-template-rows:repeat\(5,auto\)/);
});

test('Meta landing persists requested media budgets and carries them into the lead', () => {
  assert.match(html, /id="media-request-dialog"/);
  assert.match(html, /name="monthlyBudget"[^>]*type="number"[^>]*min="1"/);
  assert.match(html, /id="media-selection-bar"[^>]*hidden/);
  assert.match(html, /sessionStorage\.setItem\(storageKey/);
  assert.match(html, /monthlyBudgetManwon/);
  assert.match(html, /window\.getMediaSelections=selectionArray/);
  assert.match(html, /window\.clearMediaSelections/);
  assert.match(html, /class="media-selection-submit" href="#apply"/);
});

test('Meta landing removes the top navigation and closes with the APPSILON logo', () => {
  assert.doesNotMatch(html, /<nav\b|cta-header-diagnosis/);
  assert.match(html, /:root\{--nav-h:0px/);
  assert.match(html, /class="footer-corporation-logo" src="\.\.\/\.\.\/logos\/appsilon\.png"/);
  assert.match(html, /body\{padding-bottom:0\}/);
  assert.doesNotMatch(html, /통신판매신고번호 2021-서울강남-04074/);
  assert.match(html, /id="contact-mail-title">추가 문의가 있으신가요\?/);
  assert.match(html, /id="cta-footer-email" data-cta-position="contact_email" href="mailto:arin@appsilon\.kr\?subject=APPSILON%20문의">문의 메일 보내기<\/a>/);
  assert.equal((html.match(/mailto:arin@appsilon\.kr\?subject=/g) || []).length, 1);
  assert.match(html, /\.contact-mail-options\{display:grid;grid-template-columns:1fr;[^}]*flex:0 0 260px/);
  assert.match(html, /\.contact-mail-options a\{[^}]*min-height:50px;[^}]*background:linear-gradient\(180deg,#1f6ed0 0%,#1459b4 100%\);[^}]*color:#fff;[^}]*font-size:14px/);
  assert.match(html, /\.contact-mail-options a\{width:100%;min-height:48px;[^}]*font-size:14px\}/);
  assert.match(html, /\.contact-mail-options a:focus-visible\{outline-color:#0b2f5f\}/);
  assert.match(html, /\.contact-mail\{[^}]*padding:0;[^}]*background:transparent;[^}]*box-shadow:none/);
  assert.doesNotMatch(html, /문의 유형을 선택하면 메일 제목이 자동으로 입력됩니다\.|\.contact-mail p\{/);
});

test('Meta landing starts sections with real headings instead of template-like labels', () => {
  assert.doesNotMatch(html, /\.snap-section:not\(\.hero\)::before\{[^}]*attr\(data-section-label\)/);
  assert.doesNotMatch(html, /\.apply::before\{color:#dbeafe!important\}/);
  assert.match(html, /\.snap-section h2\{margin:5px 0 13px/);
  assert.doesNotMatch(html, /\.snap-section:not\(\.hero\)::before\{top:15px;left:14px;font-size:12px\}/);
});

test('Meta landing uses Korean-only section headings and polished Korean labels', () => {
  assert.equal((html.match(/class="kicker"/g) || []).length, 0);
  for (const oldHeading of ['RECEIPT &amp; SAVINGS', 'MEDIA BENEFITS', 'PAYMENT STRUCTURE', 'ACCOUNT RENTAL BENEFITS', 'FREE DIAGNOSIS', '>FAQ<']) {
    assert.ok(!html.includes(oldHeading), `obsolete English section heading remains: ${oldHeading}`);
  }
  for (const copy of ['지원 매체', '가장 많이 묻는 질문', '광고비 보너스와 절감액을 확인하세요']) {
    assert.ok(html.includes(copy), `missing Korean label ${copy}`);
  }
  assert.doesNotMatch(html, /가장 많이 묻는 질문 TOP 6/);
  assert.doesNotMatch(experimentJs, /가장 많이 묻는 질문 TOP 6/);
  assert.match(experimentJs, /faqTitle\.textContent='가장 많이 묻는 질문'/);
});

test('Meta landing keeps the free-diagnosis headline subordinate to the preceding section', () => {
  assert.match(html, /#apply \.apply-copy h2\{font-size:clamp\(28px,2\.65vw,34px\);line-height:1\.28\}/);
  assert.match(html, /#apply \.apply-copy h2\{font-size:23px;line-height:1\.3\}/);
});

test('Meta landing leads with the 5.4~8.0% savings rate and publishes the capped reward perks', () => {
  for (const page of [html, bonusHtml]) {
    assert.doesNotMatch(page, /budget\*\.05\*12|annualBonus=|budget\*\.027|feeResult/);
    assert.match(page, /<b>카드 수수료 절감<\/b><small>5\.4~8\.0%<\/small><\/span><strong>최대 8\.0%<\/strong>/);
    assert.match(page, /<b>대행사 리워드<\/b><small>카드 절감에 추가 적용<\/small><\/span><strong>\+최대 2\.7% 추가<\/strong>/);
    assert.match(page, /<b>매체 보너스 크레딧<\/b><small>참여 고객사 한정<\/small><\/span><strong>2~10%<\/strong>/);
    assert.doesNotMatch(page, /0\.5\s*[~～\-–]\s*2\.7|구간별 0\.5|구간별 요율/);
    assert.doesNotMatch(page, /더블\+\+/);
    assert.doesNotMatch(page, /<b>합산 혜택<\/b>/);
    assert.doesNotMatch(page, /<span>조건부 (?:더블\+\+ 리워드|캐시백 \+ 리워드 보너스)<\/span><strong id="bonus-result">/);
    assert.doesNotMatch(page, /8~9%/);
    assert.doesNotMatch(page, /최대 [0-9.]+% 혜택/);
    assert.match(page, /\.hero-savings-rate-main strong\{color:#0a9b63;font-size:40px/);
    assert.match(page, /\.hero-perks li\{display:grid;grid-template-columns:auto minmax\(0,1fr\) auto/);
    assert.match(page, /\/assets\/meta-experiment\.js\?v=20261222-2/);
  }
  for (const page of [html, bonusHtml]) {
    assert.match(page, /const annualMax=Math\.round\(budget\*12\*\.107\)/);
    assert.doesNotMatch(page, /<p class="hero-savings-rate-kicker">/);
    assert.match(page, /<p class="hero-savings-rate-main"><span>예상 최대 절감액<\/span><strong>10\.7%<\/strong><\/p>/);
    assert.match(page, /<p class="hero-savings-rate-annual"><span>연간 최대 절감액<\/span><strong>₩<span id="annual-max-result">64,200,000<\/span><\/strong><\/p>/);
    assert.match(page, /\.hero-savings-rate-annual strong\{color:#0a9b63/);
    assert.doesNotMatch(page, /id="annual-result"|<p class="hero-savings-rate-upper">|연간 <em>최소 5\.4% 기준<\/em>|8\.0% 기준 연/);
    assert.match(page, /표시 금액은 카드결제 비용 절감률 최대 8\.0%와 Meta 리워드 최대 2\.7%를 합산한 최대 10\.7% 기준 예상치입니다\. 실제 절감률은 카드·DCC 적용 여부에 따라 5\.4~8\.0%이며, Meta 리워드는 분기 유효실적 기준 최대 2\.7%로 조건 충족 시 적용됩니다\(비누진 방식\)\. 매체 보너스 크레딧은 Meta 리워드 프로그램 참여 고객사 한정으로 별도 지급됩니다\. 이용료\(일반형 USD 150 또는 1%, 관리형 5%\), 세팅비, VAT, 환율 스프레드는 별도입니다\./);
  }
  assert.doesNotMatch(html, /hero-savings-inquiry|리테인 보너스 N%|Meta 리워드 프로그램 3~10%/);
  assert.match(html, /renderCalculator\(range\.value\)/);
  assert.match(html, /Meta 리워드 <strong class="bonus-good">계약 확인 \(금액별 상이\)<\/strong>/);
  assert.match(html, /해외 결제 카드 수수료 <b>미발생<\/b>/);
  assert.doesNotMatch(html, /class="bonus-good">\+₩3,000,000/);
  assert.match(html, /이용료\(일반형 USD 150 또는 1%, 관리형 5%\), 세팅비, VAT, 환율 스프레드는 별도/);
  assert.doesNotMatch(experimentJs, /이용료·세팅비·VAT 차감 전 예시입니다\. 정확한 금액은 무료 진단에서 알려 드립니다\./);
  assert.match(experimentJs, /disclaimer\.replaceWith\(details\)/);
  assert.match(experimentJs, /<summary>조건 자세히<\/summary>/);
  assert.match(html, /\.hero-partner-note \.bonus-good\{color:#0a9b63\}/);
  assert.match(html, /aria-label="예시 금액이며 실제 혜택을 보장하지 않습니다">예시</);
  assert.doesNotMatch(html, /aria-label="예상치이며 실제 혜택을 보장하지 않습니다">예상치</);
  assert.doesNotMatch(html, /월 ₩100,000,000 집행을 가정한 카드 명세 예시/);
  assert.doesNotMatch(html, /시뮬레이션 예시이며 수수료 절감액은 보수적 5% 기준/);
  assert.match(html, /html\{scroll-snap-type:none/);
  assert.match(html, /snap-section:not\(\.hero\):not\(\.apply\)\{min-height:auto/);
  assert.match(html, /<div class="hero-savings-lower">[\s\S]*?<div class="quick-budgets"[\s\S]*?<div class="hero-savings-result[ "]/);
  assert.match(html, /\.hero-savings-lower\{display:contents\}/);
  assert.match(html, /@media\(max-width:640px\)\{\.hero-savings-lower\{[^}]*display:grid[^}]*grid-template-columns:minmax\([^}]+minmax\(0,[^}]+\}/);
  assert.match(html, /\.hero-savings-lower \.quick-budgets\{[^}]*grid-template-columns:1fr[^}]*margin-top:0/);
  assert.match(html, /\.hero-savings-lower \.hero-savings-result\{[^}]*margin-top:0/);
  assert.match(html, /\.hero-savings-lower \.chip\{min-height:36px/);
});

test('Meta A/B pages share approved claims while metabonus is a true five-flow variant', () => {
  for (const page of [html, bonusHtml]) {
    assert.match(page, /\/assets\/meta-experiment\.css\?v=20261223-2/);
    assert.doesNotMatch(page, /\/assets\/meta-experiment\.css\?v=20261213-[12]/);
    assert.doesNotMatch(page, /meta-experiment\.(?:js|css)\?v=20261210-4/);
    assert.match(page, /조건부 캐시백 \+ 리워드 보너스/);
    assert.doesNotMatch(page, /상세 리워드율과 적용 조건은 상담 시 안내합니다\./);
    assert.doesNotMatch(page, /<b>99%<\/b><span>3년\+ 재계약 신청률<\/span>/);
    assert.match(page, /const duration=1600/);
    assert.equal((page.match(/>선택<\/button>/g) || []).length, 21);
  }

  assert.match(html, /\/assets\/meta-experiment\.js\?v=20261222-2/);
  assert.match(bonusHtml, /\/assets\/meta-experiment\.js\?v=20261222-2/);
  assert.match(experimentJs, /const subtitle=document\.querySelector\('\.hero \.hero-subtitle'\)\s*\|\|\s*document\.createElement\('p'\)/);
  assert.doesNotMatch(experimentJs, /heroTitle\.nextElementSibling/);

  assert.match(html, /Meta 해외매체 카드결제<span class=\"hero-loss\">5\.4% 아끼고 보너스도 받으세요<\/span>/);
  assert.match(bonusHtml, /<h1>Meta 해외매체 카드결제<span class="hero-loss">5\.4% 아끼고 보너스도 받으세요<\/span><\/h1>/);
  assert.match(bonusHtml, /<p class="hero-subtitle">광고비를 카드 대신 계좌결제로 바꾸면 해외 결제 비용을 줄이고, 매체별 리워드도 받을 수 있어요\.<\/p>/);
  assert.match(bonusHtml, /주로 사용하는 광고 매체를 선택해주세요\./);
  assert.match(bonusHtml, /선택한 매체의 한 달 평균 광고비는 얼마인가요\?/);
  assert.match(bonusHtml, /리워드 지급알림 이메일 주소를 적어주세요\./);
  assert.match(bonusHtml, /fields:\['primaryMedia','budget','industry'\]/);
  assert.match(bonusHtml, /const primaryMedia=String\(fd\.get\('primaryMedia'\)\|\|'Meta'\)\.trim\(\)/);
  assert.match(bonusHtml, /landingForm:'two_step_media_v2',services,serviceType/);
  assert.match(bonusHtml, /selectedMedia:mediaSelections/);
  assert.doesNotMatch(bonusHtml, /selectedMedia:\[\]/);
  assert.match(bonusHtml, /primaryMediaInput\?\.value==='Meta'&&valid&&amount<1500/);
  assert.match(bonusHtml, /landing_layout:'five_flow_v1'/);
  assert.match(bonusHtml, /레이아웃: five_flow_v1/);
  assert.match(bonusHtml, /rootMargin:'-45% 0px -45% 0px'/);
  assert.match(bonusHtml, /sessionStorage\.removeItem\(storageKey\)/);
  assert.match(experimentJs, /heroTitle\.innerHTML='Meta 해외매체 카드결제<span class="hero-loss">5\.4% 아끼고 보너스도 받으세요<\/span>'/);
  assert.doesNotMatch(experimentJs, /못 챙긴 보너스도 신청하세요/);
  assert.match(experimentCss, /\.hero-subtitle-underline\{[^}]*text-decoration:underline[^}]*text-underline-offset:6px/);
  for (const page of [html, bonusHtml]) {
    assert.match(page, /<div class="money-rain" id="money-rain-receipt" aria-hidden="true"><\/div>/);
    assert.match(page, /해외매체 카드결제 = <em>5\.4~8\.0% 손실<\/em>/);
    assert.doesNotMatch(page, /data-receipt-dcc|DCC 원화결제 비용 시뮬레이션|DCC 적용 가정 8%/);
    assert.match(page, /<h2>카드결제 vs 인보이스\(임대\)<\/h2>/);
    assert.match(page, /<div class="bad">5\.4~8\.0% 발생<\/div>/);
    assert.doesNotMatch(page, /4~7%대 발생/);
    assert.match(page, /광고비 보너스와 절감액을 확인하세요/);
    assert.match(page, /<h2>가장 많이 묻는 질문<\/h2>/);
    assert.doesNotMatch(page, /가장 많이 묻는 질문 TOP 6/);
    assert.match(page, /100만 원 결제 기준 최저 수수료 가정 예시\(삼성카드 VISA 일반·DCC 3%·환율 스프레드 1.1%·국내 카드사 0.2%\)이며, 실제 카드 청구 금액은 카드사·결제 통화·환율 및 DCC 적용 여부에 따라 달라질 수 있습니다\./);
    assert.doesNotMatch(page, /카드결제→인보이스 손쉽게 변경|media-benefit-summary|해외매체 공통 혜택/);
    assert.match(page, /계정 사용료 약 5%/);
    assert.doesNotMatch(page, /인보이스 정산·광고 리워드, 대행사 보너스 제외/);
    assert.doesNotMatch(page, /계약 별표 2·3 확인|실제 고객사 Meta 광고비 카드결제내역을 분석한 예시입니다/);
  }
  assert.doesNotMatch(experimentJs, /moneyRain\.remove\(\)/);
  assert.doesNotMatch(experimentJs, /Meta 리워드 \(연, 2\.7% 최상위 구간 가정\)|절감액\+보너스 \(연간\)/);
  const experimentCopy = experimentJs.replace(/Meta 해외매체 카드결제<span class="hero-loss">5\.4% 아끼고 보너스도 받으세요<\/span>/g, '');
  assert.doesNotMatch(experimentCopy, /(?:리워드|보너스)[^'"\n]{0,40}\d+(?:\.\d+)?%|\d+(?:\.\d+)?%[^'"\n]{0,40}(?:리워드|보너스)/);
  assert.match(experimentCss, /\.receipt-stage-head h2\{font-size:clamp\(18px,5\.7vw,22px\)!important;line-height:1\.3!important;white-space:normal\}/);
  for (const page of [html, bonusHtml]) {
    assert.match(page, /\.snap-section:not\(\.hero\),\.snap-section:not\(\.hero\):not\(\.apply\),#calculator\.receipt-stage,#media-benefits\.media-unified,\.testimonial-section,#structure,#apply\{padding-block:24px\}\s*#faq\{padding-block:16px 8px\}/);
    assert.match(page, /@media\(min-width:901px\)\{\.snap-section:not\(\.hero\),#calculator\.receipt-stage,#media-benefits\.media-unified,\.testimonial-section,#structure,#apply\{padding-block:28px\}\.hero\{padding-block:40px\}\.section-head\{margin-bottom:24px\}\.receipt-stage-head\{margin-bottom:18px\}#faq\{padding-block:18px 10px\}\.contact-mail\{margin-bottom:24px\}\}/);
    assert.match(page, /#structure \.comparison\{width:calc\(100% \+ 16px\);margin-inline:-8px;border-radius:18px\}/);
    assert.match(page, /#structure \.comparison-head,#structure \.comparison-row\{grid-template-columns:1fr 1\.05fr 1\.05fr\}/);
    assert.match(page, /#structure \.comparison-head>\*,#structure \.comparison-row>\*\{padding:12px 4px;font-size:clamp\(11px,3\.15vw,12px\);letter-spacing:-\.045em\}/);
    assert.match(page, /@media\(max-width:340px\)\{#structure \.comparison-head>\*,#structure \.comparison-row>\*\{padding-inline:3px;font-size:10\.75px\}\}/);
  }

  assert.match(bonusHtml, /name="robots" content="noindex,follow"/);
  assert.match(bonusHtml, /rel="canonical" href="https:\/\/ads\.appsilon\.co\.kr\/meta"/);
  assert.match(bonusHtml, /Meta 실험 랜딩 \/lp\/metabonus 유입/);
  assert.deepEqual([...bonusHtml.matchAll(/data-flow-step="([1-5])"/g)].map(match => Number(match[1])), [1, 2, 3, 4, 5]);
  assert.match(bonusHtml, /data-section="core-proposition" data-flow-step="1"/);
  assert.match(bonusHtml, /id="payment-cost-example" data-section="payment-cost-diagnosis" data-flow-step="2"/);
  assert.match(bonusHtml, /data-section="operations-and-benefits" data-flow-step="3"/);
  assert.match(bonusHtml, /data-section="customer-evidence" data-flow-step="4"/);
  assert.match(bonusHtml, /data-section="consultation-and-faq" data-flow-step="5"/);
  for (const page of [html, bonusHtml]) {
    assert.doesNotMatch(page, /hero-partner-lockup/);
  }
  assert.match(bonusHtml, /\.metabonus-five-flow \.hero-cta-row \.btn,\.metabonus-five-flow \.hero-card-cta,\.metabonus-five-flow \.sticky-cta \.btn\{min-height:52px\}/);
  assert.match(bonusHtml.match(/<header class="snap-section hero"[\s\S]*?<\/header>/)?.[0] || '', /class="hero-media-marquee media-marquee" data-mono-slider/);
  assert.doesNotMatch(bonusHtml, /class="payment-flow"/);
  assert.doesNotMatch(bonusHtml, /class="benefit-grid"/);
  assert.match(bonusHtml, /key:'ad-profile'/);
  assert.match(bonusHtml, /key:'contact-profile'/);
  assert.doesNotMatch(bonusHtml, /key:'media-profile'|key:'business-profile'/);
  assert.match(bonusHtml, /textContent='1 \/ 2'/);
  assert.match(bonusHtml, /setAttribute\('aria-valuemax','2'\)/);
  assert.match(bonusHtml, /findIndex\(step=>\[\.\.\.step\.querySelectorAll\('input:not\(\[type="checkbox"\]\),select'\)\]\.some\(control=>!control\.checkValidity\(\)\)\)/);
  assert.match(html, /실험 배정: '\+\(window\.metaLandingExperiment\?\.variant\|\|'none'\)/);
  assert.match(bonusHtml, /실험 배정: '\+\(window\.metaLandingExperiment\?\.variant\|\|'none'\)/);
  assert.match(experimentJs, /const experimentId='meta_bonus_v1'/);
  assert.match(experimentJs, /Meta 해외매체 카드결제<span class=\"hero-loss\">5\.4% 아끼고 보너스도 받으세요<\/span>/);
  assert.doesNotMatch(experimentJs, /Meta 광고비를 카드로 내면, 예시 기준 매달 약 5\.4%가 더 나갑니다/);
  assert.equal((html.match(/Meta·Google 해외매체 카드결제 수수료로 최소 5\.4%가 낭비되는 구조와 매체별 리워드 적용 가능성을 확인하세요\./g) || []).length, 3);
  assert.match(experimentJs, /const cookieName='meta_lp_variant_v1'/);
  assert.match(experimentJs, /crypto\.getRandomValues/);
  assert.match(experimentJs, /let newlyAssigned=false/);
  assert.match(experimentJs, /newlyAssigned=true/);
  assert.match(experimentJs, /readCookie\(cookieName\)===assigned/);
  assert.match(experimentJs, /else\{assigned='';enrolled=false\}/);
  assert.match(experimentJs, /if\(newlyAssigned\|\|cleanPath!==target\)/);
  assert.match(experimentJs, /location\.replace/);
  assert.match(experimentJs, /\['popular','domestic','overseas'\]/);
  assert.match(experimentJs, /push\('lp_experiment_assignment'/);
  assert.match(experimentJs, /push\('lp_scroll_depth'/);
  assert.match(experimentJs, /push\('lp_engaged_time'/);
  assert.match(experimentJs, /push\('lp_calculator_interaction'/);
  assert.match(bonusHtml, /track\('lp_flow_view'/);
  assert.match(bonusHtml, /track\('form_start'\)/);
  assert.doesNotMatch(bonusHtml, /hero-receipt-link|const receiptLink=/);
  assert.match(bonusHtml, /id="cta-footer-email" data-cta-position="contact_email"[^>]*>문의 메일 보내기<\/a>/);
  assert.match(bonusHtml, /\.contact-mail-options a:focus-visible\{outline-color:#0b2f5f\}/);
  assert.doesNotMatch(bonusHtml, /광고비 절감 진단 문의/);
  assert.match(bonusHtml, /\.metabonus-five-flow #media,\.metabonus-five-flow #case\{display:none!important\}/);
  assert.doesNotMatch(bonusHtml, /ar-chat-toggle/);
  assert.match(bonusHtml, /formVisibility\.observe\(formSection\)/);
  assert.doesNotMatch(experimentJs, /getElementById\('structure'\)[\s\S]*?structure\.hidden=true/);
  assert.match(experimentJs, /\[3,5,7,8,10,11\]/);
  assert.doesNotMatch(experimentCss, /meta-bonus #structure\[hidden\]/);
  assert.match(experimentCss, /\.faq details\[hidden\]/);

  const mediaLogoSources = page => [...page.matchAll(/<div class="media-connection-logo"><img src="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(mediaLogoSources(bonusHtml), mediaLogoSources(html));
});

test('Meta bonus lead form follows its content height instead of reserving blank space', () => {
  assert.match(experimentCss, /html\.meta-bonus \.bonus-form-step\{min-height:0;justify-content:flex-start\}/);
  assert.match(experimentCss, /@media\(max-width:640px\)\{html\.meta-bonus \.bonus-form-step\{min-height:0\}/);
  assert.doesNotMatch(experimentCss, /html\.meta-bonus \.bonus-form-step\{min-height:(?:420|510)px/);
});

test('Meta control and bonus share the two-step lead-form contract', () => {
  for (const page of [html, bonusHtml]) {
    assert.match(page, /주로 사용하는 광고 매체를 선택해주세요\./);
    assert.match(page, /선택한 매체의 한 달 평균 광고비는 얼마인가요\?/);
    assert.match(page, /리워드 지급알림 이메일 주소를 적어주세요\./);
    assert.match(page, /fields:\['primaryMedia','budget','industry'\]/);
    assert.match(page, /fields:\['company','url','name','email','phone'\]/);
    assert.match(page, /form-step bonus-form-step/);
    assert.match(page, /textContent='1 \/ 2'/);
    assert.match(page, /setAttribute\('aria-valuemax','2'\)/);
    assert.match(page, /landing_form:'two_step_v1'/);
    assert.match(page, /폼: two_step_media_v2/);
    assert.match(page, /const primaryMedia=String\(fd\.get\('primaryMedia'\)\|\|'Meta'\)\.trim\(\)/);
    assert.match(page, /track\('form_start'\)/);
  }
  assert.match(html, /form\.classList\.add\('meta-two-step-form'\)/);
  assert.match(html, /landing_layout:'legacy_flow_v1'/);
  assert.match(html, /primaryMediaInput\?\.value==='Meta'&&valid&&amount<1500/);
  assert.match(html, /const services=\[\.\.\.new Set\(\[\.\.\.requestedServices,/);
  assert.match(html, /form\.requestSubmit\(\)/);
  assert.match(html, /event\.stopImmediatePropagation\(\)/);
  for (const page of [html, bonusHtml]) {
    assert.match(page, /event\.isComposing\|\|event\.keyCode===229/);
    assert.match(page, /!event\.isComposing&&event\.keyCode!==229&&event\.key==='Enter'/);
  }
  assert.match(html, /setAttribute\('aria-invalid','true'\)/);
  assert.match(html, /setAttribute\('role','group'\)/);
  assert.match(html, /syncLeadFormSelection\(activeMedia,value\)/);
  assert.match(html, /syncBudgetValidity\(\)/);
  assert.match(html, /removeAttribute\('data-user-edited'\)/);
  assert.doesNotMatch(html, /leadBudget\?\.dispatchEvent\(new Event\('input'/);
  assert.match(experimentJs, /landing_layout:isBonus\?'five_flow_v1':'legacy_flow_v1'/);
  assert.match(experimentJs, /landing_form:'two_step_v1'/);
  for (const page of [html, bonusHtml]) assert.match(page, /primary_media:primaryMedia/);
});

test('two-step forms use accessible horizontal-logo touch tiles for requested media and reject generic URLs', () => {
  for (const page of [html, bonusHtml]) {
    assert.match(page, /two-step-lead-controls\.css\?v=20261214-10/);
    assert.match(page, /type="module" src="\/assets\/two-step-lead-controls\.js\?v=20261221-1/);
    assert.match(page, /landingForm:'two_step_media_v2'/);
    assert.match(page, /const requestedServices=requestedMedia\.length\?requestedMedia:\[primaryMedia\]/);
  }
  for (const media of ['Meta','Google','NAVER','Kakao','TikTok','YouTube','당근','Toss','X','LinkedIn','Apple Search Ads','기타']) {
    assert.match(leadInputPolicyJs, new RegExp(`['"]${media}['"]`));
  }
  assert.match(leadControlsJs, /import \{ MEDIA_ALIASES, REQUESTED_MEDIA, normalizeAdvertiserUrl, consumerEmailDomain, isConsumerEmail \}/);
  assert.match(leadControlsJs, /name="requestedMedia"/);
  assert.match(leadControlsJs, /selectControl\.hidden=true/);
  assert.match(leadControlsJs, /전체의 한 달 평균 광고비/);
  assert.match(leadControlsJs, /stepQuestion\.textContent='어떤 매체 혜택이 궁금하세요\?'/);
  assert.match(leadControlsJs, /if\(stepHelp\)stepHelp\.remove\(\)/);
  assert.doesNotMatch(leadControlsJs, /신청 매체를 모두 선택하고 전체 월 광고비와 업종을 입력해주세요/);
  assert.match(rootHtml, /어떤 매체 혜택이 궁금하세요\?/);
  assert.doesNotMatch(rootHtml, />희망 서비스 /);
  assert.match(leadControlsJs, /aria-labelledby/);
  for (const asset of ['meta','google','naver','kakao','tiktok']) assert.match(leadControlsJs, new RegExp(`/lp/meta/assets/media-slider-v2/${asset}-tight-v2\\.png`));
  for (const asset of ['youtube','toss-ads','x-ads','linkedin','apple-search-ads-v1']) assert.match(leadControlsJs, new RegExp(`/logos/supplied-v8/${asset}\\.png`));
  assert.match(leadControlsJs, /\/logos\/media-cutout-v1\/danggeun\.png/);
  assert.match(leadControlsJs, /class="requested-media-logo"[^>]+alt=""/);
  assert.match(leadControlsJs, /requested-media-name--sr/);
  assert.match(leadControlsJs, /logo\.addEventListener\('error'/);
  assert.match(leadControlsJs, /class="requested-media-check"[^>]+aria-hidden="true"/);
  assert.match(leadControlsCss, /\.requested-media-tile\{[^}]*min-height:60px/);
  assert.match(leadControlsCss, /\.requested-media-tile\{[^}]*padding:8px 17px;/, 'desktop logo tiles keep symmetric inline padding so logos stay centered');
  assert.doesNotMatch(leadControlsCss, /\.requested-media-tile\{[^}]*padding:8px 24px 8px 10px/);
  assert.match(leadControlsCss, /\.requested-media-check\{position:absolute;top:2px;right:2px;[^}]*width:15px;height:15px/);
  assert.match(leadControlsCss, /@media\(max-width:640px\)[\s\S]*\.requested-media-check\{top:2px;right:2px;/);
  assert.match(leadControlsCss, /\.requested-media-logo\{[^}]*height:25px;max-width:min\(112px,100%\)/);
  assert.match(leadControlsCss, /\.requested-media-name--sr\{/);
  assert.match(leadControlsCss, /input:checked\+\.requested-media-tile \.requested-media-check/);
  assert.match(leadControlsCss, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(leadControlsCss, /@media\(max-width:640px\)[\s\S]*\.requested-media-tile\{min-height:62px/);
  for (const host of ['google.com', 'naver.com', 'facebook.com']) assert.match(leadInputPolicyJs, new RegExp(host.replace('.', '\\.')));
  assert.match(leadControlsJs, /포털·매체 홈페이지는 사용할 수 없습니다/);
});

test('supplied Apple Search Ads lockup is a transparent, tightly cropped RGBA asset', async () => {
  const file = await readFile(new URL('../logos/supplied-v8/apple-search-ads-v1.png', import.meta.url));
  assert.deepEqual(file.subarray(0, 8), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  assert.equal(file.readUInt32BE(16), 355);
  assert.equal(file.readUInt32BE(20), 80);
  assert.equal(file[25], 6, 'Apple Search Ads lockup must retain RGBA transparency');
  const { width, height, pixels } = decodeRgbaPng(file);
  const alpha = [];
  for (let offset = 3; offset < pixels.length; offset += 4) alpha.push(pixels[offset]);
  assert.equal(Math.min(...alpha), 0, 'Apple Search Ads lockup must include transparent negative space');
  assert.equal(Math.max(...alpha), 255, 'Apple Search Ads lockup must retain fully opaque artwork');
  assert.ok(alpha.filter(value => value === 0).length / alpha.length > 0.4, 'most Apple lockup negative space must remain transparent');
  const at = (x, y) => pixels[((y * width) + x) * 4 + 3];
  for (const [x, y] of [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]]) assert.equal(at(x, y), 0, `Apple lockup corner ${x},${y} must be transparent`);
  for (let x = 0; x < width; x += 1) assert.equal(at(x, 0) + at(x, height - 1), 0, `Apple lockup horizontal edge ${x} must be transparent`);
  for (let y = 0; y < height; y += 1) assert.equal(at(0, y) + at(width - 1, y), 0, `Apple lockup vertical edge ${y} must be transparent`);
});

test('Normalized media cutouts are valid transparent PNG files', async () => {
  const assets = ['meta', 'google', 'tiktok', 'naver', 'kakao', 'x', 'linkedin', 'pinterest', 'snapchat', 'youtube', 'line', 'amazon', 'reddit', 'apple', 'yahoo', 'kt-townboard', 'focus-media', 'unity-ads', 'mediameet'];
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const asset of assets) {
    const file = await readFile(new URL(`../logos/media-cutout-v1/${asset}.png`, import.meta.url));
    assert.deepEqual(file.subarray(0, 8), pngSignature, `invalid PNG signature for ${asset}`);
    assert.equal(file[25], 6, `missing RGBA color type for ${asset}`);
  }
  const toss = await readFile(new URL('../logos/toss.png', import.meta.url));
  assert.deepEqual(toss.subarray(0, 8), pngSignature, 'invalid official Toss PNG');
  assert.equal(toss[25], 6, 'official Toss logo must retain RGBA transparency');
  const suppliedToss = await readFile(new URL('../logos/toss-user-cutout-v1.png', import.meta.url));
  assert.deepEqual(suppliedToss.subarray(0, 8), pngSignature, 'invalid user-supplied Toss PNG');
  assert.equal(suppliedToss[25], 6, 'user-supplied Toss logo must retain RGBA transparency');
  const heroLogo = await readFile(new URL('../logos/appsilon-white-wordmark-v1.png', import.meta.url));
  assert.deepEqual(heroLogo.subarray(0, 8), pngSignature, 'invalid APPSILON hero logo PNG');
  assert.equal(heroLogo[25], 6, 'APPSILON hero logo must retain RGBA transparency');
});

test('BillyJo-style benefit cutouts are valid transparent PNG files', async () => {
  const assets = ['benefit-continuity-live1-v1', 'benefit-data-live1-v1', 'benefit-invoice-live1-v1', 'payment-card-live1-v1', 'payment-invoice-live1-v1', 'payment-operations-live1-v1'];
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const asset of assets) {
    const file = await readFile(new URL(`../lp/meta/assets/${asset}.png`, import.meta.url));
    assert.deepEqual(file.subarray(0, 8), pngSignature, `invalid PNG signature for ${asset}`);
    assert.equal(file[25], 6, `missing RGBA color type for ${asset}`);
  }
});

test('Credit-card network logos are valid SVG files', async () => {
  for (const asset of ['mastercard', 'unionpay']) {
    const file = await readFile(new URL(`../logos/${asset}.svg`, import.meta.url), 'utf8');
    assert.match(file, /<svg\b/);
    assert.ok(file.length > 300, `unexpectedly small SVG for ${asset}`);
  }
});

test('Meta landing keeps section headlines compact on mobile', () => {
  assert.match(html, /h1\{font-size:clamp\(40px,3\.5vw,48px\)\}\.hero-line\{display:block;white-space:nowrap\}/);
  assert.match(html, /@media \(max-width:640px\)\{\.snap-section h2\{font-size:25px\}\}/);
  assert.match(html, /@media \(max-width:360px\)\{\.snap-section h2\{font-size:22px\}\}/);
});

test('Meta landing applies the reviewed mobile readability and evidence contract', () => {
  assert.doesNotMatch(html, /<b>1,800억\+<\/b><span>누적 집행 광고비<\/span>/);
  assert.doesNotMatch(html, /자사 집계 기준 · 재계약 신청률은 2023~2026 평균, 월 광고비 1,000만 원 이상 고객사 기준/);
  assert.match(html, /\.snap-section:not\(\.hero\)::before\{content:none\}/);
  assert.match(html, /\.receipt-stage \.receipt\{width:min\(100%,400px\)\}/);
  assert.match(html, /\.receipt-stage \.receipt-row:not\(\.total\)>span::after\{content:"";flex:1;[^}]*border-bottom:1px dotted/);
  assert.match(html, /\.benefit\{grid-template-columns:72px minmax\(0,1fr\);gap:16px/);
  assert.match(html, /@media\(max-width:640px\)\{[\s\S]*?\.apply-points\{grid-template-columns:1fr/);
  assert.match(html, /\.apply-point\{[^}]*font-size:16px/);
  assert.match(html, /\.contact-mail\{margin-bottom:24px\}/);
  assert.match(html, /@media\(max-width:640px\)\{[\s\S]*?\.contact-mail\{margin-bottom:18px\}/);
  assert.equal((html.match(/무료 광고비 절감 진단/g) || []).length, 2);
  assert.match(html, /id="cta-sticky-diagnosis"[^>]*>문의하기<\/a>/);
});

test('Meta landing removes the slide-like section accent and floats the mobile CTA without a backdrop', () => {
  assert.doesNotMatch(html, /\.snap-section(?:\.is-visible)?:not\(\.hero\)::after/);
  assert.match(html, /\.sticky-cta\{[^}]*padding:0 14px 6px;[^}]*background:transparent;[^}]*transform:translateY\(120%\)/);
  assert.doesNotMatch(html, /\.sticky-cta\{[^}]*backdrop-filter/);
  assert.match(html, /\.sticky-cta \.btn\{[^}]*min-height:48px;[^}]*box-shadow:0 10px 28px rgba\(7,21,47,\.3\),0 3px 8px rgba\(7,21,47,\.18\)/);
});

test('Meta landings link every APPSILON logo and the footer to the official homepage', () => {
  for (const page of [html, bonusHtml]) {
    const homeLink = (location, cls = 'appsilon-home-link') => `<a class="${cls}" href="https://www.appsilon.co.kr" target="_blank" rel="noopener" aria-label="APPSILON 공식 홈페이지" data-appsilon-home="${location}">`;
    assert.ok(page.includes(homeLink('header_logo', 'appsilon-home-link hero-appsilon-link') + '<img class="hero-appsilon-logo" src="../../logos/appsilon-white-wordmark-v1.png" alt="APPSILON"></a>'));
    assert.ok(page.includes(homeLink('faq_logo') + '<img class="appsilon-footer-logo" src="../../logos/appsilon.png" alt="APPSILON"></a>'));
    assert.ok(page.includes(homeLink('footer_logo') + '<img class="footer-corporation-logo" src="../../logos/appsilon.png" alt="APPSILON"></a>'));
    assert.ok(page.includes('data-appsilon-home="footer_text">공식 홈페이지 appsilon.co.kr</a>'));
    assert.doesNotMatch(page, /<img class="(hero-appsilon-logo|appsilon-footer-logo|footer-corporation-logo)"[^>]*>(?!<\/a>)/);
    assert.match(page, /\.appsilon-home-link\{display:block;width:fit-content;max-width:100%;line-height:0;border-radius:6px\}/);
    assert.match(page, /if\(link\)track\('appsilon_home_click',\{link_location:link\.dataset\.appsilonHome,link_url:link\.href\}\)/);
    assert.doesNotMatch(page, />운영사 홈페이지</);
  }
});

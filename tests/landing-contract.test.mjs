import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const homeStoryJs = await readFile(new URL('../assets/home-story-ui.js', import.meta.url), 'utf8');
const homeStoryCss = await readFile(new URL('../assets/home-story-ui.css', import.meta.url), 'utf8');
const leadApi = await readFile(new URL('../api/lead.js', import.meta.url), 'utf8');
const leadInput = await readFile(new URL('../lib/lead-input.js', import.meta.url), 'utf8');
const leadInputPolicy = await readFile(new URL('../assets/lead-input-policy-20261214-v1.js', import.meta.url), 'utf8');
const leadStatusApi = await readFile(new URL('../api/lead-status.js', import.meta.url), 'utf8');
const gtmConfig = JSON.parse(await readFile(new URL('../gtm-import.json', import.meta.url), 'utf8'));

test('social metadata stays cache-versioned while the promotional homepage banner is removed', () => {
  const socialAssetUrl = 'https://partneragency.net/lp/meta/assets/social/og-2027-second-close-supplied-v11.png?v=20261213-logos';
  assert.match(html, /property="og:title" content="2027 매체비 절감 \+ 보너스프로그램 2차 마감"/);
  assert.equal((html.match(new RegExp(socialAssetUrl.replaceAll('/', '\\\/').replace('?', '\\?'), 'g')) || []).length, 3);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.doesNotMatch(html, /id="campaign-2027-second-close"|id="cta-campaign-banner"|class="root-campaign-section"/);
  assert.doesNotMatch(html, /<img src="\/lp\/meta\/assets\/social\/og-2027-second-close\.jpg"/);
});

test('media comparison cards keep the expected ordered contract', () => {
  const ids = [...html.matchAll(/<div class="media-detail(?: featured)?" id="([^"]+)">/g)].map((match) => match[1]);
  assert.deepEqual(ids, ['m-meta', 'm-google', 'm-tiktok', 'm-pinterest', 'm-global', 'm-naver', 'm-toss', 'm-kakao', 'm-domestic']);
  assert.equal((html.match(/class="m-price-compare"/g) || []).length, 9);
  assert.equal((html.match(/class="m-price-row is-partner"/g) || []).length, 9);
  const section = html.match(/<section id="supported-media"[\s\S]*?<\/section>/)?.[0] || '';
  assert.match(section, /Meta 리워드 \+최대 2\.7% 추가 · 그 외 매체의 조건부 캐시백 \+ 리워드 보너스 상세 리워드율과 적용 조건은 상담 시 안내합니다\./);
  assert.match(section, /<div class="m-benefit">\+ Meta 리워드 \+최대 2\.7% 추가<\/div>/);
  assert.equal((section.match(/조건부 캐시백 \+ 리워드 보너스/g) || []).length, 9);
  assert.doesNotMatch(html, /더블\+\+|0\.5\s*[~～\-–]\s*2\.7/);
  assert.doesNotMatch(section, /class="m-price-val">약 (?:7|4\.8|4)%/);
  assert.equal((section.match(/<strong class="m-price-val">5\.4~8\.0%<\/strong>/g) || []).length, 5);
  assert.doesNotMatch(section, /보너스 크레딧 약 [\d.~]+%|매체별 보너스 약 [\d.~]+%|예상 보너스[\s\S]*?약 14%|보너스·할인[\s\S]*?최대 14%/);
});

test('Codeit-inspired navigation is scoped to the homepage and preserves native hash ownership', () => {
  assert.equal((html.match(/href="\/assets\/home-story-ui\.css"/g) || []).length, 1);
  assert.equal((html.match(/src="\/assets\/home-story-ui\.js"/g) || []).length, 1);
  const storyNav = html.match(/<nav class="home-story-nav"[\s\S]*?<\/nav>/)?.[0] || '';
  const links = [...storyNav.matchAll(/class="home-story-nav__link[^"\n]*" href="(#[^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links, ['#fee-truth', '#cases', '#supported-media', '#home-process', '#apply', '#service-guide']);
  assert.match(html, /<section id="supported-media"/);
  assert.doesNotMatch(homeStoryJs, /scrollIntoView/);
  assert.match(homeStoryJs, /strip\.scrollTo\(\{ left: Math\.max\(0, left\), behavior: smooth && !reduceMotion \? 'smooth' : 'auto' \}\)/);
  assert.match(homeStoryJs, /requestUpdate\(\);/);
  assert.match(homeStoryJs, /window\.innerHeight \+ window\.scrollY >= document\.documentElement\.scrollHeight - 4/);
  assert.match(homeStoryJs, /function restoreInitialHashPosition\(\)/);
  assert.match(homeStoryJs, /document\.readyState === 'complete'/);
  assert.match(homeStoryJs, /window\.addEventListener\('load', restoreInitialHashPosition, \{ once: true \}\)/);
  assert.match(homeStoryJs, /getComputedStyle\(target\)\.scrollMarginTop/);
  assert.match(homeStoryJs, /window\.scrollTo\(\{ top: Math\.max\(0, top\), left: window\.scrollX, behavior: 'auto' \}\)/);
  assert.doesNotMatch(homeStoryJs, /location\.hash\s*=|history\.(?:pushState|replaceState)/);
  assert.match(homeStoryCss, /scroll-margin-top:calc\(var\(--home-story-top\) \+ 76px\)/);
  const resetScroll = html.match(/function resetLandingScroll\(\)\{[\s\S]*?\n    \}/)?.[0] || '';
  assert.match(resetScroll, /if \(location\.hash\) return/);
  assert.doesNotMatch(resetScroll, /history\.replaceState/);
});

test('customer proof carousel is accessible, looped, swipeable, and silent on initialization', () => {
  const carousel = html.match(/<div class="home-result-carousel"[\s\S]*?<div class="review-disclaimer">/)?.[0] || '';
  assert.match(carousel, /role="region" aria-roledescription="carousel"/);
  assert.equal((carousel.match(/class="case home-result-carousel__slide"/g) || []).length, 2);
  assert.equal((carousel.match(/data-carousel-dot=/g) || []).length, 2);
  assert.match(carousel, /class="home-result-carousel__status" aria-live="polite" aria-atomic="true"/);
  assert.match(carousel, /class="home-result-carousel__dots" role="group" aria-label="고객 사례 선택"/);
  assert.doesNotMatch(carousel, /home-result-carousel__track"[^>]*aria-live/);
  assert.match(homeStoryJs, /\(nextIndex \+ slides\.length\) % slides\.length/);
  assert.match(homeStoryJs, /Math\.abs\(dx\) < 45 \|\| Math\.abs\(dx\) <= Math\.abs\(dy\)/);
  assert.match(homeStoryJs, /show\(0, 'initial', false\)/);
  assert.match(homeStoryCss, /touch-action:pan-y/);
});

test('four-step process uses WAI-ARIA tabs and intrinsic image dimensions', () => {
  const process = html.match(/<section class="home-process" id="home-process">[\s\S]*?<\/section>/)?.[0] || '';
  assert.equal((process.match(/role="tab"/g) || []).length, 4);
  assert.equal((process.match(/role="tabpanel"/g) || []).length, 4);
  assert.equal((process.match(/role="tabpanel" aria-labelledby="[^"]+" tabindex="0"/g) || []).length, 4);
  assert.equal((process.match(/class="home-process__panel"/g) || []).length, 4);
  assert.match(process, /payment-card-live1-v1\.png" width="512" height="512"/);
  assert.match(process, /benefit-data-live1-v1\.png" width="1122" height="1402"/);
  assert.match(process, /payment-invoice-live1-v1\.png" width="512" height="512"/);
  assert.match(process, /payment-operations-live1-v1\.png" width="512" height="512"/);
  for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) assert.ok(homeStoryJs.includes(key), `missing keyboard key ${key}`);
  assert.match(homeStoryJs, /activate\(0, false, false\)/);
  assert.match(homeStoryCss, /min-height:44px/);
  assert.match(homeStoryCss, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(homeStoryCss, /html\{scroll-behavior:auto\}/);
});

test('fee evidence, itemized receipt, and invoice explanation keep their intended disclosure contract', () => {
  for (const selector of ['.card-statement-wrap', '.fee-flow-explainer', '.other-cards-warning']) {
    assert.ok(homeStoryJs.includes(`section.querySelector('${selector}')`), `missing fee panel ${selector}`);
  }
  assert.match(homeStoryJs, /panels\[tabIndex\]\.hidden = !selected/);
  assert.doesNotMatch(homeStoryJs, /setupReceiptDisclosure\(\);/);
  assert.doesNotMatch(homeStoryJs, /setupSolutionTabs\(\);/);
  assert.doesNotMatch(html, /class="receipt-cost-toggle"|class="statement-annotation"|class="sfb card-flow"/);
  assert.equal((html.match(/class="sfb invoice-flow"/g) || []).length, 1);
  assert.equal((html.match(/class="receipt-row (?:fee|subtotal)"/g) || []).length, 4);
  for (const label of ['실제 청구 내역', '수수료 발생 단계', '카드사별 차이']) assert.ok(homeStoryJs.includes(label));
  assert.match(homeStoryJs, /tablist\.setAttribute\('role', 'tablist'\)/);
  assert.match(homeStoryJs, /tab\.setAttribute\('role', 'tab'\)/);
  assert.match(homeStoryJs, /panels\[index\]\.setAttribute\('role', 'tabpanel'\)/);
  assert.match(homeStoryCss, /#fee-truth \[data-fee-panel\]\[hidden\]\{display:none!important\}/);
  assert.ok(homeStoryCss.includes('.media-detail:target{scroll-margin-top:calc(var(--home-story-top) + 76px)}'));
});

test('supported media keeps reusable sliders while benefits use keyboard-friendly folder tabs', () => {
  for (const selector of ['.media-logos-grid', '.media-detail-grid']) {
    assert.ok(homeStoryJs.includes(`document.querySelector('${selector}')`), `missing slider ${selector}`);
  }
  assert.doesNotMatch(homeStoryJs, /document\.querySelector\('\.meta-benefit-grid'\)/);
  assert.match(homeStoryJs, /document\.querySelector\('\.benefit-folders'\)/);
  for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) assert.ok(homeStoryJs.includes(key));
  assert.match(homeStoryJs, /home_benefit_tab_change/);
  assert.match(homeStoryJs, /mediaSlider\.items\.findIndex/);
  assert.match(homeStoryJs, /track\.setAttribute\('aria-label', label\)/);
  assert.match(homeStoryJs, /track\.tabIndex = 0/);
  assert.match(homeStoryJs, /track\.scrollTo\(\{ left: Math\.max\(0, item\.offsetLeft - firstOffset\)/);
  assert.match(homeStoryJs, /function getStops\(\)/);
  assert.match(homeStoryJs, /event\.key !== 'ArrowLeft' && event\.key !== 'ArrowRight'/);
  assert.match(homeStoryCss, /\.renew-slider-button:focus-visible/);
  assert.match(homeStoryCss, /\.benefit-folders\{[^}]*grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/);
  assert.match(homeStoryCss, /\.benefit-panel\[hidden\]\{display:none!important\}/);
});

test('long comparison is progressive disclosure and conversion markup is explicit', () => {
  assert.match(homeStoryJs, /button\.className = 'compare-disclosure'/);
  assert.match(homeStoryJs, /button\.setAttribute\('aria-expanded', 'false'\)/);
  assert.match(homeStoryJs, /section\.classList\.toggle\('is-expanded'\)/);
  assert.match(homeStoryCss, /\.home-story-enhanced \.compare:not\(\.is-expanded\) \.cmp-wrap/);
  assert.match(html, /<form class="lead" id="lead-form" data-form-type="consultation"/);
  assert.match(html, /id="cta-hero"[^>]*data-cta-position="hero_apply"/);
  assert.match(html, /id="cta-sticky-mobile"[^>]*data-cta-position="sticky_mobile"/);
  assert.match(html, /const locationName = el\.dataset\.ctaPosition \|\|/);
});

test('trust footer exposes verified operator and working policy destinations', () => {
  for (const copy of ['앱실론코퍼레이션(주)', '810-81-01685', '2021-서울강남-04074', '평일 09:00–18:00', '서울 강남구 역삼로 136길, 6층 (신명빌딩)']) {
    assert.ok(html.includes(copy), `missing verified footer copy: ${copy}`);
  }
  assert.doesNotMatch(html, /href="#">(?:개인정보처리방침|이용약관)/);
  assert.match(html, /id="service-guide"/);
  assert.match(html, /서비스 제공 및 운영 주체<\/b> 앱실론코퍼레이션\(주\)/);
  assert.match(html, /id="privacy-policy"/);
  assert.match(html, /개인정보 처리자: 앱실론코퍼레이션\(주\)/);
  assert.match(html, /보유·이용 기간: 동의일로부터 2년/);
  assert.match(html, /국외 처리위탁: Google LLC\(Google Contacts,/);
  assert.match(html, /회사가 승인한 담당자 계정에서 고객 연락 및 상담 관리/);
  assert.match(html, /국외 이전을 원하지 않으면 신청 정보를 제출하지 않는 방법으로 거부/);
  assert.match(html, /general_privacy_form/);
  assert.match(html, /<p class="agree-note">신청 시 입력하신 정보는 앱실론코퍼레이션\(주\) <a class="consent-detail" href="\/#privacy-policy" target="_blank" rel="noopener">개인정보 수집·이용 안내<\/a>에 따라 광고비 진단과 연락에만 활용됩니다\.<\/p>/);
  assert.doesNotMatch(html, /class="agree"|수집·이용에 동의합니다|\(목적: 광고비 진단·연락 \/ 보유·이용 기간: 2년\)/);
  assert.match(html, /<p><b>공식 홈페이지<\/b> <a class="footer-home-link" href="https:\/\/www\.appsilon\.co\.kr" target="_blank" rel="noopener" data-appsilon-home="footer_business">appsilon\.co\.kr<\/a><\/p>/);
  assert.doesNotMatch(html, /영동대로128길|보관: 12개월|보유 기간: 12개월/);
});

test('deadline strip stays date-driven without a redundant hero recruitment label', () => {
  assert.match(html, /id="deadline-strip" data-deadline=""/);
  assert.match(html, /const raw = \(strip\.dataset\.deadline/);
  assert.doesNotMatch(html, /2026 Q1|26년 2분기 마감/);
  assert.equal((html.match(/2026년 4분기 무료 진단 접수 중/g) || []).length, 0);
  assert.doesNotMatch(html, /2026년 4분기 마지막 모집/);
});

test('homepage keeps the receipt while removing redundant labels and compressing vertical rhythm', () => {
  assert.match(html, /<div class="receipt" id="receipt">/);
  assert.match(html, /class="card-statement"/);
  for (const removedCopy of ['CASE A', 'CASE B', 'Credit Bonus', 'Meta BONUS', 'Global Media', '계정 Support', '무료 진단 리포트 포함 항목', '시작하는 순간, 시작되는 엄청난 혜택']) {
    assert.doesNotMatch(html, new RegExp(removedCopy));
  }
  assert.doesNotMatch(html, /class="home-process__(?:eyebrow|kicker)"/);
  assert.match(homeStoryCss, /\.dark-zone \.hero\{padding:0!important\}/);
  assert.match(homeStoryCss, /\.hero-grid\{align-items:center;min-height:560px;padding-block:32px 30px\}/);
  assert.match(homeStoryCss, /\.hero-mega-number\{font-size:clamp\(52px,5\.7vw,72px\)/);
  assert.match(homeStoryCss, /#fee-truth\{padding:68px 0!important/);
  assert.match(homeStoryCss, /#cases\{padding:68px 0!important/);
  assert.match(homeStoryCss, /@media\(max-width:700px\)[\s\S]*?\.hero-mega-number\{font-size:clamp\(46px,12\.4vw,60px\)\}/);
  assert.match(homeStoryCss, /@media\(max-width:700px\)[\s\S]*?\.meta-benefits\{padding:38px 0!important\}/);
  assert.match(homeStoryCss, /@media\(max-width:340px\)[\s\S]*?font-size:26px!important/);
});

test('folder benefits and supported-media marquee keep the visual contract', () => {
  assert.equal((html.match(/class="benefit-folder"/g) || []).length, 6);
  assert.equal((html.match(/class="benefit-panel"/g) || []).length, 6);
  assert.equal((html.match(/role="tabpanel" aria-labelledby="benefit-tab-/g) || []).length, 6);
  for (const label of ['결제 비용', '조건부 리워드', '세금계산서', '전담 지원', '데이터 소유', '안전한 이전']) {
    assert.ok(html.includes(`>${label}</button>`), `missing benefit tab: ${label}`);
  }
  for (const fact of ['해외 결제 수수료 0원', '리워드 별표 2·3 확인', '월 단위 세금계산서 정산', '전담 매니저 확인 후 대응', '광고 데이터 100% 고객 소유', '구조 확인 후 이전 범위 안내']) {
    assert.ok(html.includes(fact), `missing benefit fact: ${fact}`);
  }
  assert.match(html, /benefit-data-live1-v1\.png" width="1122" height="1402"/);
  assert.equal((html.match(/class="hero-media-cell"/g) || []).length, 16);
  assert.equal((html.match(/class="hero-media-loop"/g) || []).length, 2);
  assert.equal((html.match(/class="hero-media-lockup"/g) || []).length, 4);
  assert.equal((html.match(/<span>YouTube<\/span>/g) || []).length, 0);
  assert.equal((html.match(/<span>LinkedIn Ads<\/span>/g) || []).length, 0);
  assert.match(html, /\.hero-media-cell\[data-brand="meta"\] img\{[^}]*filter:grayscale\(1\) brightness\(0\) invert\(1\)/);
  assert.match(html, /\.hero-media-cell\[data-brand="tiktok"\] img\{[^}]*filter:grayscale\(1\) brightness\(0\) invert\(1\)/);
  assert.match(html, /\.hero-media-cell\[data-brand="toss"\] img\{[^}]*filter:grayscale\(1\) brightness\(0\) invert\(1\)/);
  assert.doesNotMatch(html, /class="section-tag"|META INVOICE AD-ACCOUNT/);
  assert.match(html, /Meta, Google 등 해외매체 광고계정 혜택/);
  assert.match(html, /해외매체 카드 결제는 <span class="loss-red">추가 비용이 발생합니다<\/span>/);
  assert.doesNotMatch(html, /해외매체 원화\(KRW\) 카드결제 = 돈먹는하마|해외매체 카드결제 = <span class="loss-red">돈 새는 구멍<\/span>/);
  assert.doesNotMatch(html, /Meta 광고비, 결제 방식만 바꿔도|해외 광고매체 월 광고비/);
  assert.match(homeStoryCss, /\.meta-benefits\{padding:52px 0!important/);
  assert.match(html, /\.receipt h4\{[\s\S]*?font-size:17px/);
  assert.doesNotMatch(html, /META PARTNER ACCOUNT|기존 캠페인과 데이터는 그대로 두고/);
  assert.match(html, /--font-sans:'Pretendard'/);
  assert.doesNotMatch(html, /font-family:'Courier New'|font-family:Georgia/);
  assert.doesNotMatch(html, /2026년 4분기 무료 진단 접수 중/);
  assert.ok(html.indexOf('class="hero-media-marquee"') < html.indexOf('class="hero-mega"'), 'media marquee must render above the hero offer');
  assert.doesNotMatch(html, /\.hero-media-marquee\{[^}]*border:/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.hero-media-track\{animation:none\}/);
  assert.doesNotMatch(html, /🌎|🇰🇷|💳|🎁|🛡️|⚠|🚫|🏆|🏢|⚡|📋|🏷️|📧|📱|💰|🎯|🛒|📌|⚙️|💸|⭐|📊|🌐|💬|📉|🤔|💵|💴|🦛/u);
});

test('CTA experiment exposes all four copies and counts lead only after backend success', () => {
  for (const copy of ['무료 진단 신청', '지금 혜택 확인', '혜택 비교하기', '내 지원금 확인']) {
    assert.ok(html.includes(copy), `missing CTA variant: ${copy}`);
  }
  assert.match(html, /partneragency_cta_copy_v1/);
  assert.match(html, /sendCtaExperimentEvent\('exposure'/);
  assert.match(html, /sendCtaExperimentEvent\('click'/);
  assert.match(html, /ctaLeadEventId:/);
  assert.ok(leadApi.indexOf("event_type: 'lead'") > leadApi.indexOf('const savedAnywhere'));
});

test('lead conversion uses one dataLayer event with Meta browser/server deduplication fields', async () => {
  const trackBody = html.match(/function track\(eventName, params\) \{[\s\S]*?\n  \}/)?.[0] || '';
  assert.equal((trackBody.match(/dataLayer\.push/g) || []).length, 1);
  assert.doesNotMatch(trackBody, /window\.gtag|window\.fbq/);
  assert.match(html, /function metaBrowserIdentifiers\(\)/);
  assert.match(html, /return 'lead-' \+ Date\.now\(\)\.toString\(36\) \+ '-' \+ Math\.random\(\)\.toString\(36\)\.slice\(2, 12\)/);
  assert.match(html, /metaEventId: metaEventId/);
  assert.match(html, /fbp: metaIds\.fbp/);
  assert.match(html, /fbc: metaIds\.fbc/);
  assert.match(html, /event_id: data\.metaEventId/);
  assert.match(leadApi, /graph\.facebook\.com\/v24\.0/);
  assert.match(leadApi, /const eventId = `lead:\$\{submissionKey\}`/);
  assert.match(leadApi, /event_id: eventId/);
  assert.match(leadApi, /metaUserData\.fbp = fbp/);
  assert.match(leadApi, /metaUserData\.fbc = fbc/);
  assert.match(leadApi, /if \(!capiResponse\.ok \|\| Number\(capiResult\.events_received \|\| 0\) < 1\)/);
  const gtm = JSON.stringify(gtmConfig);
  assert.match(gtm, /DLV - event_id/);
  assert.match(gtm, /eventID: \{\{DLV - event_id\}\}/);
  assert.ok(leadApi.indexOf('const savedAnywhere') < leadApi.indexOf('graph.facebook.com/v24.0'), 'CAPI must run only after a lead is persisted');
  assert.match(leadApi, /\(!j\.id && j\.duplicate !== true\)/);
  assert.match(html, /try \{ return decodeURIComponent\(raw\); \} catch \(error\) \{ return raw; \}/);
});

test('GTM import uses unique entity IDs and resolves every user-variable reference', () => {
  const version = gtmConfig.containerVersion;
  for (const [kind, idKey] of [['tag', 'tagId'], ['trigger', 'triggerId'], ['variable', 'variableId']]) {
    const ids = version[kind].map((entity) => entity[idKey]);
    assert.equal(new Set(ids).size, ids.length, `${kind} IDs must be unique`);
  }

  const definedNames = new Set([
    ...version.variable.map((variable) => variable.name),
    ...version.builtInVariable.map((variable) => variable.name),
  ]);
  const tagSource = JSON.stringify(version.tag);
  for (const match of tagSource.matchAll(/\{\{([^}]+)\}\}/g)) {
    assert.ok(definedNames.has(match[1]), `undefined GTM variable reference: ${match[1]}`);
  }
});

test('lead completion copy follows provider acceptance and polls queued receipts', () => {
  assert.match(leadApi, /receipt: studioReceipt/);
  assert.match(leadStatusApi, /MARKETING_STUDIO_LEAD_TOKEN/);
  assert.match(leadStatusApi, /\/api\/leads\/receipt-status/);
  assert.match(html, /function receiptCopy\(receipt\)/);
  assert.match(html, /입력하신 휴대폰 번호로 접수 안내 문자를 보내드렸습니다/);
  assert.match(html, /\['sent','failed','needs_review','skipped'\]/);
  assert.match(html, /\/api\/lead-status\?submissionKey=/);
  assert.match(html, /Date\.now\(\)\+75000/);
  assert.match(html, /검토 후 이메일로 안내드립니다/);
  assert.doesNotMatch(html, /평일 24시간 이내 담당자가 연락드립니다/);
});

test('lead submissions use Studio as the idempotent workboard without Monday writes', () => {
  assert.match(html, /form\.dataset\.submissionKey \|\| ctaId\(\)/);
  assert.match(html, /submissionKey: submissionKey/);
  assert.match(leadApi, /submission_key: submissionKey/);
  assert.match(leadApi, /page_url: typeof body\.pageUrl === 'string'/);
  assert.match(leadApi, /const sinks = \{ supabase: false, studio: false, email: false \}/);
  assert.match(leadApi, /if \(studioResult\.duplicate === true\)/);
  assert.doesNotMatch(leadApi, /api\.monday\.com|MONDAY_API_TOKEN|createMondayItem/);
});

test('lead submissions require a clearly labelled website or app address end to end', () => {
  assert.match(html, /광고할 웹사이트\/앱 주소/);
  assert.match(html, /<input required type="url" name="url\[\]"/);
  assert.match(html, /if \(urls\.length === 0\)/);
  assert.match(leadApi, /normalizeAdvertiserUrls\(rawUrls\)/);
  assert.match(leadApi, /missing field: urls/);
  assert.match(leadApi, /generic advertiser url/);
  assert.match(leadApi, /isTwoStepMediaForm\s*\? normalizeAdvertiserUrls\(rawUrls\)/);
  assert.match(leadApi, /restrictedAdvertiserSearchText\(rawUrls\)/);
  assert.match(leadApi, /const services = normalizeServiceValues\(body\.services\)/);
  for (const host of ['google.com', 'naver.com', 'facebook.com']) assert.match(leadInputPolicy, new RegExp(host.replace('.', '\\.')));
  assert.match(leadApi, /광고할 웹사이트\/앱 주소/);
});

test('both landing and API keep monthly budget as an exact integer in 만원 units', () => {
  assert.match(html, /class="budget-number-control">\s*<input required type="number" name="budget" id="budget" inputmode="numeric" placeholder="예: 7500" min="0" max="999999999" step="1"/);
  assert.match(html, /<span aria-hidden="true">만원<\/span>/);
  assert.match(html, /만원 단위로 숫자만 입력해주세요\. 예: 7500 = 월 7,500만 원/);
  assert.doesNotMatch(html, /name="budget"[^>]*step="100"/);

  const parserSource = leadApi.match(/function parseBudgetManwon\(value\) \{[\s\S]*?\n\}/)?.[0] || '';
  const valueSource = leadApi.match(/function leadValueForBudgetManwon\(value\) \{[\s\S]*?\n\}/)?.[0] || '';
  const helpers = Function(`const MAX_BUDGET_MANWON = 999999999;\n${parserSource}\n${valueSource}\nreturn { parseBudgetManwon, leadValueForBudgetManwon };`)();
  assert.equal(helpers.parseBudgetManwon('7500'), '7500');
  assert.equal(helpers.parseBudgetManwon('0007'), '7');
  for (const invalid of ['7.5', '1e3', '1000.0', '1,000', '1000만원', '-1', '', '1000000000']) assert.equal(helpers.parseBudgetManwon(invalid), null);
  assert.equal(helpers.leadValueForBudgetManwon('500'), 10);
  assert.equal(helpers.leadValueForBudgetManwon('1000'), 50);
  assert.equal(helpers.leadValueForBudgetManwon('5000'), 200);
  assert.equal(helpers.leadValueForBudgetManwon('10000'), 1000);
  assert.match(leadApi, /budget:\s+budgetManwon/);
  assert.match(leadApi, /Number\(budgetManwon\) >= 1000/);
  assert.match(leadApi, /content_category: budgetTierForManwon\(budgetManwon\)/);
  assert.match(leadApi, /budget_manwon: Number\(budgetManwon\)/);
  assert.match(html, /function validateBudgetInput\(input\)/);
  assert.match(html, /f === 'budget' && !validateBudgetInput\(el\)/);
  assert.match(html, /budget_tier: budgetTier/);
  assert.match(html, /budget_manwon: budgetManwon/);
});

test('homepage uses one qualified payment-cost model without unsupported partner causation', () => {
  assert.match(html, /계산기는 카드결제 비용 절감률 하한 5\.4%만 반영합니다\. Meta 리워드\(분기 유효실적 기준 최대 2\.7%, 비누진\)는 표시 금액에 포함하지 않으며/);
  assert.match(html, /<div class="hero-mega-label">카드결제 비용 5\.4~8\.0% 절감 \+ Meta 리워드 \+최대 2\.7% 추가<\/div>/);
  assert.match(html, /<span class="hero-mega-reward">최대<\/span> <span data-count-target="10\.7" data-count-decimals="1">10\.7<\/span>/);
  assert.match(html, /const feeSave = part \* 0\.054;/);
  assert.doesNotMatch(html, /part \* 0\.05;|수수료 4\.8~7\.8%|cmp-bad">4 ~ 7%|약 <b>4 ~ 9%/);
  assert.match(html, /카드 최종 청구 금액/);
  assert.match(html, /data-count-target="105693800"/);
  assert.match(html, /data-count-target="5693800"/);
  assert.match(html, /data-count-target="68325600"/);
  assert.match(html, /파트너 계정 자체가 경매 우대나 성과 개선을 보장하지 않습니다/);
  assert.doesNotMatch(html, /입찰 신뢰도가 올라가면서/);
  assert.doesNotMatch(html, /광고 담당자 한 명의 연봉이 사라집니다/);
  assert.doesNotMatch(html, /Meta Badged Marketing Partner/);
  assert.match(html, /Meta Partner Directory 등재 이력/);
  assert.doesNotMatch(html, /const bonus\s+= part \* 0\.027|const minBonus = part \* 0\.10|const maxBonus = part \* 0\.17/);
  assert.match(html, /표시 금액은 카드결제 비용 절감률 하한 5\.4%만 계산한 예시입니다\(실제 5\.4~8\.0%\)\. Meta 리워드 최대 2\.7% 추가분은 표시 금액에 포함하지 않으며, 이용료는 별도입니다/);
  assert.match(html, /가정 연간 결제비용 절감액/);
  assert.match(html, /<span>상세 리워드율<\/span>[\s\S]*?<span class="num">상담 시 안내<\/span>/);
  assert.doesNotMatch(html, /data-count-target="2\.7"|Meta 최상위 구간 가정 예시|국내 매체 리워드 범위 예시/);
  assert.match(html, /\.hero-mega-label\{[^}]*word-break:keep-all/);
  assert.match(html, /카드결제 비용 절감에 Meta 리워드가 추가됩니다\. 이용료 별도\./);
  assert.match(html, /const hideInputs = mode === 'domestic'/);
  assert.match(html, /\.calc-range-wrap'\)\.classList\.toggle\('hidden', hideInputs\)/);
  assert.doesNotMatch(html, /function fmtRange\(/);
  assert.match(html, /const decimals = parseInt\(el\.dataset\.countDecimals \|\| '0', 10\)/);
  assert.match(html, /return decimals > 0 \? rounded\.toFixed\(decimals\) : String\(rounded\)/);
});

test('APPSILON logos link to the official homepage in a new tab without breaking the lead form', () => {
  const nav = html.slice(html.indexOf('<nav class="top">'), html.indexOf('</nav>'));
  assert.match(nav, /<a href="https:\/\/www\.appsilon\.co\.kr" class="logo" target="_blank" rel="noopener" aria-label="APPSILON 공식 홈페이지" data-appsilon-home="header_logo">\s*<img class="logo-img" src="logos\/appsilon\.png"/);
  assert.doesNotMatch(nav, /<a href="#" class="logo"/);
  const footer = html.slice(html.indexOf('<footer id="trust-footer">'), html.indexOf('</footer>'));
  assert.match(footer, /class="footer-brand" href="https:\/\/www\.appsilon\.co\.kr" target="_blank" rel="noopener" aria-label="APPSILON 공식 홈페이지" data-appsilon-home="footer_logo"/);
  assert.match(footer, />appsilon\.co\.kr<\/a>/);
  for (const match of html.matchAll(/<a [^>]*data-appsilon-home="[^"]+"[^>]*>/g)) {
    assert.match(match[0], /href="https:\/\/www\.appsilon\.co\.kr"/);
    assert.match(match[0], /target="_blank"/);
    assert.match(match[0], /rel="noopener"/);
  }
  assert.match(html, /track\('appsilon_home_click', \{ link_location: link\.getAttribute\('data-appsilon-home'\), link_url: link\.href \}\)/);
  const catchAll = gtmConfig.containerVersion.trigger.find((trigger) => trigger.name === 'CE - All Custom Events (catch-all)');
  assert.ok(catchAll, 'appsilon_home_click reaches GTM through the existing catch-all custom-event trigger');
});

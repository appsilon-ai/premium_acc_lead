import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
for (const page of ['meta', 'metabonus']) {
  test(`${page} overseas summary uses approved copy`, async () => {
    const html = await readFile(new URL(`../lp/${page}/index.html`, import.meta.url), 'utf8');
    assert.ok(html.includes('<span>해외매체 공통 혜택</span><strong>① 카드수수료 5.4~8.0% → 0%<br>② 조건부 캐시백 + 리워드 보너스<br>(Meta 리워드 +최대 2.7% 추가)</strong><small>Meta 외 매체의 상세 리워드율과 적용 조건은 상담 시 안내합니다.</small></article>'));
    assert.ok(!html.includes('더블++'));
    assert.ok(!/0\.5\s*[~～\-–]\s*2\.7|구간별 0\.5/.test(html));
    assert.ok(html.includes('<span>국내매체</span><strong>매체 캐시백 + 프로모션 보너스</strong><small>상세 캐시백·보너스 조건은 상담 시 안내합니다.</small></article>'));
    assert.ok(!html.includes('해외카드 결제 수수료 0원 + 리워드는 계약 시기 및 조건에 따라 달라집니다.'));
    assert.ok(!html.includes('LINE Ads는 대행사 보너스가 적용되지 않으며, 실제 혜택은 매체·계정·계약 조건에 따라 달라집니다.'));
    assert.ok(html.includes('<img src="../../logos/media-cutout-v1/line.png" alt="LINE Ads Platform"></div><div class="media-connection-copy"><strong>연결 가능</strong><span>계정 사용료 약 5%</span>'));
    assert.ok(!html.includes('인보이스 정산·광고 리워드, 대행사 보너스 제외'));
    assert.ok(!html.includes('카드 결제 비용 약 5.7% 절감 예시 + 매체별 리워드'));
    assert.ok(!html.includes('5.7~8.0%'));
    assert.ok(!/(?<![\d.])5~8%/.test(html));
  });
}

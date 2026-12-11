import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
for (const page of ['meta', 'metabonus']) {
  test(`${page} overseas summary uses approved copy`, async () => {
    const html = await readFile(new URL(`../lp/${page}/index.html`, import.meta.url), 'utf8');
    assert.ok(html.includes('<strong>카드 결제 비용 약 5.7% 절감 + 추가 리워드</strong><small>해외카드 결제 수수료 0원 + 리워드는 계약 시기 및 조건에 따라 달라집니다.</small>'));
    assert.ok(!html.includes('카드 결제 비용 약 5.7% 절감 예시 + 매체별 리워드'));
  });
}

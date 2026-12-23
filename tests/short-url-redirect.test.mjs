import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const ads = { type: 'host', value: 'ads.appsilon.co.kr' }

test('root on every host sends visitors to /meta', () => {
  const rule = config.redirects.find((r) => r.source === '/')
  assert.ok(rule, 'missing root redirect')
  assert.equal(rule.destination, '/meta')
  assert.equal(rule.permanent, false)
  assert.equal(rule.has, undefined)
  assert.equal(rule.missing, undefined)
  assert.equal(config.redirects.filter((r) => r.source === '/').length, 1)
})

test('/meta is served in place on every host', () => {
  assert.equal(config.redirects.find((r) => r.source === '/meta'), undefined)
  const rule = config.rewrites.find((r) => r.source === '/meta')
  assert.ok(rule, 'missing /meta rewrite')
  assert.equal(rule.destination, '/lp/meta')
  assert.equal(rule.has, undefined)
})

test('former homepage is served at /bonus and /lp/bonus', () => {
  for (const source of ['/bonus', '/lp/bonus']) {
    const rule = config.rewrites.find((r) => r.source === source)
    assert.ok(rule, `missing rewrite for ${source}`)
    assert.equal(rule.destination, '/')
    assert.equal(config.redirects.find((r) => r.source === source), undefined)
  }
})

test('former homepage uses root-absolute logo paths so it renders under /lp/bonus', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(html, /["']logos\//)
  assert.match(html, /<meta property="og:url" content="https:\/\/partneragency\.net\/bonus" \/>/)
})

test('short /metabonus URL still redirects to its landing page outside ads.appsilon.co.kr', () => {
  const rule = config.redirects.find((r) => r.source === '/metabonus' && !r.has)
  assert.ok(rule, 'missing redirect for /metabonus')
  assert.equal(rule.destination, '/lp/metabonus')
  assert.equal(rule.permanent, false)
  assert.deepEqual(rule.missing, [ads])
})

test('ads.appsilon.co.kr keeps clean /metabonus and canonical /lp/* redirects', () => {
  const rewrite = config.rewrites.find((r) => r.source === '/metabonus')
  assert.ok(rewrite, 'missing ads rewrite for /metabonus')
  assert.equal(rewrite.destination, '/lp/metabonus')
  assert.deepEqual(rewrite.has, [ads])
  for (const [source, destination] of [['/lp/meta', '/meta'], ['/lp/metabonus', '/metabonus']]) {
    const rule = config.redirects.find((r) => r.source === source && r.has)
    assert.ok(rule, `missing ads redirect for ${source}`)
    assert.equal(rule.destination, destination)
    assert.deepEqual(rule.has, [ads])
  }
})

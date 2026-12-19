import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))

test('short /meta and /metabonus URLs redirect to their landing pages', () => {
  for (const [source, destination] of [['/meta', '/lp/meta'], ['/metabonus', '/lp/metabonus']]) {
    const rule = config.redirects.find((r) => r.source === source && !r.has)
    assert.ok(rule, `missing redirect for ${source}`)
    assert.equal(rule.destination, destination)
    assert.equal(rule.permanent, false)
    assert.deepEqual(rule.missing, [{ type: 'host', value: 'ads.appsilon.co.kr' }])
  }
})

test('ads.appsilon.co.kr serves clean /meta and /metabonus routes without touching partneragency.net', () => {
  const ads = { type: 'host', value: 'ads.appsilon.co.kr' }
  for (const [source, destination] of [['/meta', '/lp/meta'], ['/metabonus', '/lp/metabonus']]) {
    const rule = config.rewrites.find((r) => r.source === source)
    assert.ok(rule, `missing ads rewrite for ${source}`)
    assert.equal(rule.destination, destination)
    assert.deepEqual(rule.has, [ads])
  }
  for (const [source, destination] of [['/lp/meta', '/meta'], ['/lp/metabonus', '/metabonus'], ['/', '/meta']]) {
    const rule = config.redirects.find((r) => r.source === source && r.has)
    assert.ok(rule, `missing ads redirect for ${source}`)
    assert.equal(rule.destination, destination)
    assert.deepEqual(rule.has, [ads])
  }
})

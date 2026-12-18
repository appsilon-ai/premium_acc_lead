import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))

test('short /meta and /metabonus URLs redirect to their landing pages', () => {
  for (const [source, destination] of [['/meta', '/lp/meta'], ['/metabonus', '/lp/metabonus']]) {
    const rule = config.redirects.find((r) => r.source === source)
    assert.ok(rule, `missing redirect for ${source}`)
    assert.equal(rule.destination, destination)
    assert.equal(rule.permanent, false)
  }
})

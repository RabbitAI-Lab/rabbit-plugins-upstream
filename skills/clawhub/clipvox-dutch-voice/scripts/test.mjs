// Mock-only tests: no network, no wallet, no payment. Run: node scripts/test.mjs
import assert from 'node:assert/strict'
import { writeFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { transcribe, clipvoxPolicy, priceUsd, parseArgs, CLIPVOX_PAY_TO, BASE_MAINNET, USDC_BASE } from './transcribe.mjs'

let n = 0
const t = async (name, fn) => { await fn(); n++; console.log('ok', name) }
const env = { CLIPVOX_URL: 'https://example.test' }
const res = (status, obj) => new Response(typeof obj === 'string' ? obj : JSON.stringify(obj), { status })
const dir = await mkdtemp(join(tmpdir(), 'clipvox-'))
const ogg = join(dir, 'note.ogg')
await writeFile(ogg, Buffer.from('OggS fake audio'))
const empty = join(dir, 'empty.ogg')
await writeFile(empty, '')

await t('price model B', () => {
  assert.equal(priceUsd(), 0.01)
  assert.equal(priceUsd(2.5), 0.01)
  assert.equal(priceUsd(3), 0.012)
  assert.equal(priceUsd(10), 0.04)
})

await t('policy keeps only ClipVox / Base / USDC / under cap', () => {
  const ok = { network: BASE_MAINNET, payTo: CLIPVOX_PAY_TO.toLowerCase(), asset: USDC_BASE, amount: '10000' }
  const p = clipvoxPolicy(0.05)
  assert.equal(p(2, [ok]).length, 1)
  assert.equal(p(2, [{ ...ok, payTo: '0x000000000000000000000000000000000000dEaD' }]).length, 0)
  assert.equal(p(2, [{ ...ok, network: 'eip155:84532' }]).length, 0)
  assert.equal(p(2, [{ ...ok, asset: '0x0000000000000000000000000000000000000001' }]).length, 0)
  assert.equal(p(2, [{ ...ok, amount: '60000' }]).length, 0)
})

await t('args', () => {
  assert.deepEqual(parseArgs(['a.ogg']), { input: 'a.ogg', minutes: undefined, json: false })
  assert.deepEqual(parseArgs(['a.ogg', '--minutes', '4', '--json']), { input: 'a.ogg', minutes: 4, json: true })
  assert.throws(() => parseArgs([]))
  assert.throws(() => parseArgs(['a.ogg', '--minutes', '11']))
})

await t('no key -> clear error, no call', async () => {
  await assert.rejects(transcribe(ogg, { env }), /CLIPVOX_PRIVATE_KEY/)
})

await t('local ogg file -> text, lang=nl, ogg content-type', async () => {
  let seen
  const paidFetch = async (url, init) => { seen = { url, init }; return res(200, { text: ' Hallo, dit is een test. ', language: 'nl', paid_minutes: 2.5 }) }
  const { text } = await transcribe(ogg, { env, paidFetch })
  assert.equal(text, 'Hallo, dit is een test.')
  assert.equal(seen.url, 'https://example.test/transcribe?lang=nl')
  assert.equal(seen.init.headers['content-type'], 'audio/ogg')
})

await t('https url -> JSON audio_url', async () => {
  let body
  const paidFetch = async (_u, init) => { body = JSON.parse(init.body); return res(200, { text: 'ok' }) }
  await transcribe('https://x.test/a.ogg', { env, paidFetch })
  assert.deepEqual(body, { audio_url: 'https://x.test/a.ogg' })
})

await t('refuses http/other schemes, missing and empty files', async () => {
  const paidFetch = async () => { throw new Error('should not be called') }
  await assert.rejects(transcribe('http://x.test/a.ogg', { env, paidFetch }), /https/)
  await assert.rejects(transcribe(join(dir, 'nope.ogg'), { env, paidFetch }), /not found/)
  await assert.rejects(transcribe(empty, { env, paidFetch }), /non-empty/)
})

await t('long clip: retries once with the minutes the server asks', async () => {
  const urls = []
  const paidFetch = async (url) => {
    urls.push(url)
    if (urls.length === 1) return res(402, { error: { code: 'paid_too_little', message: 'audio is 200 s; you paid for 150 s. Retry with ?minutes=4' } })
    return res(200, { text: 'lang bericht' })
  }
  const { text } = await transcribe(ogg, { env, paidFetch })
  assert.equal(text, 'lang bericht')
  assert.equal(urls[1], 'https://example.test/transcribe?lang=nl&minutes=4')
})

await t('long clip above the cap: refused, no second call', async () => {
  let calls = 0
  const paidFetch = async () => { calls++; return res(402, { error: { code: 'paid_too_little', message: 'Retry with ?minutes=10' } }) }
  await assert.rejects(transcribe(ogg, { env: { ...env, CLIPVOX_MAX_USD: '0.02' }, paidFetch }), /above CLIPVOX_MAX_USD/)
  assert.equal(calls, 1)
})

await t('server error -> not charged message', async () => {
  const paidFetch = async () => res(502, { error: { code: 'model_error', message: 'transcription failed; you are not charged' } })
  await assert.rejects(transcribe(ogg, { env, paidFetch }), /HTTP 502 \(not charged\)/)
})

await t('guard refusal is reported as nothing paid', async () => {
  const paidFetch = async () => { throw new Error('No payment requirements matched the policy') }
  await assert.rejects(transcribe(ogg, { env, paidFetch }), /Nothing was paid/)
})

console.log(`${n} tests ok`)

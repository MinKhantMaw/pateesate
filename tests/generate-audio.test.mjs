import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateAudio, ssml } from '../scripts/generate-audio.mjs'

test('generates, skips, and replaces audio using the source text and manifest', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pateesate-audio-test-'))
  try {
    await mkdir(join(root, 'src', 'data'), { recursive: true })
    await writeFile(join(root, 'package.json'), '{"type":"module"}')
    await writeFile(join(root, 'src', 'data', 'defaultCategories.ts'), `export const defaultCategories = [{ items: [{ id: 'one', name: 'first', ttsText: 'say <this> & that' }, { id: 'two', name: 'second' }] }]`)
    await writeFile(join(root, 'src', 'data', 'defaultCombos.ts'), `export const defaultCombos = [{ id: 'combo', steps: [{ itemId: 'two' }] }]`)
    const calls = []
    const request = async (url, options) => {
      calls.push({ url, ...options })
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
    }
    const options = { root, key: 'test-key', region: 'test-region', voice: 'my-MM-NilarNeural', force: false, request }
    assert.deepEqual(await generateAudio(options), { generated: 2, skipped: 0, failed: 0 })
    assert.equal(calls[0].body, ssml('say <this> & that', options.voice))
    assert.match(calls[0].body, /say &lt;this&gt; &amp; that/)
    assert.match(calls[0].body, /rate="-10%"/)
    assert.match(calls[0].body, /time="300ms"/)
    assert.equal(calls[0].headers['X-Microsoft-OutputFormat'], 'audio-16khz-64kbitrate-mono-mp3')
    assert.equal(calls[1].body, ssml('second', options.voice))
    const manifestPath = join(root, 'public', 'audio', 'manifest.json')
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    assert.equal(manifest.one.src, 'audio/one.mp3')
    assert.equal(manifest.one.voice, options.voice)
    assert.ok(!Number.isNaN(Date.parse(manifest.one.generatedAt)))
    assert.deepEqual(await generateAudio(options), { generated: 0, skipped: 2, failed: 0 })
    assert.equal(calls.length, 2)
    assert.deepEqual(await generateAudio({ ...options, voice: 'my-MM-ThihaNeural', force: true }), { generated: 2, skipped: 0, failed: 0 })
    assert.equal(JSON.parse(await readFile(manifestPath, 'utf8')).one.voice, 'my-MM-ThihaNeural')
    const failed = await generateAudio({ ...options, force: true, request: async () => new Response(null, { status: 403 }) })
    assert.deepEqual(failed, { generated: 0, skipped: 0, failed: 2 })
    assert.equal(JSON.parse(await readFile(manifestPath, 'utf8')).one.voice, 'my-MM-ThihaNeural')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('all default category and combo items are included', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pateesate-audio-test-'))
  try {
    const data = join(root, 'src', 'data')
    await mkdir(data, { recursive: true })
    await writeFile(join(root, 'package.json'), '{"type":"module"}')
    for (const file of ['defaultCategories.ts', 'defaultCombos.ts']) {
      await copyFile(new URL(`../src/data/${file}`, import.meta.url), join(data, file))
    }
    const { defaultCategories } = await import('../src/data/defaultCategories.ts')
    const ids = defaultCategories.flatMap(category => category.items.map(item => item.id)).sort()
    const result = await generateAudio({
      root, key: 'test-key', region: 'test-region', voice: 'my-MM-NilarNeural', force: false,
      request: async () => new Response(new Uint8Array([1]), { status: 200 }),
    })
    assert.equal(result.failed, 0)
    assert.deepEqual(Object.keys(JSON.parse(await readFile(join(root, 'public', 'audio', 'manifest.json'), 'utf8'))).sort(), ids)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { constants, existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export function ssml(text, voice) {
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
  return `<speak version="1.0" xml:lang="my-MM"><voice name="${escape(voice)}"><prosody rate="-10%">${escape(text)}</prosody><break time="300ms"/></voice></speak>`
}

async function loadData(root, path) {
  return import(pathToFileURL(join(root, 'src', 'data', path)).href)
}

async function fileExists(path) {
  try {
    await access(path, constants.F_OK)
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

export async function generateAudio({ root, key, region, voice, force, request = fetch }) {
  const output = join(root, 'public', 'audio')
  const manifestPath = join(output, 'manifest.json')
  const [{ defaultCategories }, { defaultCombos }] = await Promise.all([loadData(root, 'defaultCategories.ts'), loadData(root, 'defaultCombos.ts')])
  const items = defaultCategories.flatMap(category => category.items)
  const ids = new Set()
  for (const item of items) {
    if (!/^[A-Za-z0-9_-]+$/.test(item.id) || ids.has(item.id) || typeof item.name !== 'string' || typeof (item.ttsText ?? item.name) !== 'string') throw new Error('Invalid or duplicate default item.')
    ids.add(item.id)
  }
  for (const combo of defaultCombos) {
    if (combo.steps.some(step => !ids.has(step.itemId))) throw new Error(`Combo ${combo.id} references an unknown item.`)
  }
  await mkdir(output, { recursive: true })
  const manifest = await fileExists(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')) : {}
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Invalid audio manifest.')
  let generated = 0
  let skipped = 0
  let failed = 0
  for (const item of items) {
    const path = join(output, `${item.id}.mp3`)
    if (!force && await fileExists(path)) {
      skipped++
      if (manifest[item.id]?.src !== `audio/${item.id}.mp3` || typeof manifest[item.id]?.voice !== 'string' || typeof manifest[item.id]?.generatedAt !== 'string') {
        console.error(`${item.id}: existing file has no manifest metadata; use --force to regenerate it.`)
        failed++
      }
      continue
    }
    try {
      const response = await request(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-16khz-64kbitrate-mono-mp3',
        },
        body: ssml(item.ttsText ?? item.name, voice),
      })
      if (!response.ok) throw new Error(`Azure returned HTTP ${response.status}`)
      const audio = Buffer.from(await response.arrayBuffer())
      if (!audio.length) throw new Error('Azure returned an empty audio file')
      const temporaryPath = `${path}.tmp`
      await writeFile(temporaryPath, audio)
      await rename(temporaryPath, path)
      manifest[item.id] = { src: `audio/${item.id}.mp3`, voice, generatedAt: new Date().toISOString() }
      await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
      generated++
      console.log(`Generated ${item.id}`)
    } catch (error) {
      failed++
      console.error(`Failed ${item.id}: ${error.message}`)
    }
  }
  console.log(`Audio: ${generated} generated, ${skipped} skipped, ${failed} failed.`)
  return { generated, skipped, failed }
}

async function main() {
  const args = process.argv.slice(2)
  let voice = 'my-MM-NilarNeural'
  let force = false
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--force') force = true
    else if (args[i] === '--voice' && args[i + 1]) voice = args[++i]
    else if (args[i].startsWith('--voice=')) voice = args[i].slice(8)
    else if (args[i] === '--help') {
      console.log('Usage: npm run gen:audio -- [--voice my-MM-NilarNeural] [--force]')
      return
    } else throw new Error(`Unknown or incomplete argument: ${args[i]}`)
  }
  if (!/^my-MM-[A-Za-z]+Neural$/.test(voice)) throw new Error('Voice must be a Burmese Azure neural voice.')
  const envFile = join(root, '.env.local')
  if (existsSync(envFile)) process.loadEnvFile(envFile)
  const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } = process.env
  if (!key || !region) throw new Error('Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in .env.local or the environment.')
  if (!/^[a-z0-9-]+$/.test(region)) throw new Error('Invalid Azure Speech region.')
  const result = await generateAudio({ root, key, region, voice, force })
  if (result.failed) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}

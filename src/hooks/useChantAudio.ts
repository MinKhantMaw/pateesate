import { useEffect, useRef, useState } from 'react'
import type { ChantItem, Settings } from '../types'

type Manifest = Record<string, { src: string }>
type Playback = { id: string; kind: 'file' | 'voice'; paused: boolean }
const unavailable = 'အသံဖိုင် မရနိုင်ပါ'

function audioUrl(src: string) {
  return new URL(src, new URL(import.meta.env.BASE_URL, document.baseURI)).href
}

export function useChantAudio(current: ChantItem, next: ChantItem | undefined, settings: Settings) {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [playback, setPlayback] = useState<Playback | null>(null)
  const [message, setMessage] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const active = useRef<Playback | null>(null)
  const generation = useRef(0)

  function setActive(value: Playback | null) {
    active.current = value
    setPlayback(value)
  }

  function stop() {
    generation.current++
    audio.current?.pause()
    if (active.current?.kind === 'voice' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    setActive(null)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetch(audioUrl('audio/manifest.json'), { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Audio manifest unavailable')
        return response.json() as Promise<unknown>
      })
      .then(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid audio manifest')
        const entries: Manifest = {}
        for (const [id, entry] of Object.entries(value)) {
          if (!/^[A-Za-z0-9_-]+$/.test(id) || !entry || typeof entry !== 'object' || !('src' in entry) || entry.src !== `audio/${id}.mp3` || !('voice' in entry) || typeof entry.voice !== 'string' || !('generatedAt' in entry) || typeof entry.generatedAt !== 'string') throw new Error('Invalid audio manifest entry')
          entries[id] = { src: entry.src }
        }
        setManifest(entries)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setManifest({})
          setMessage(unavailable)
        }
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const synth = window.speechSynthesis
    const update = () => setVoice(synth.getVoices().find(entry => entry.lang.toLowerCase().startsWith('my')) ?? null)
    update()
    synth.addEventListener('voiceschanged', update)
    return () => synth.removeEventListener('voiceschanged', update)
  }, [])

  useEffect(() => {
    const player = new Audio()
    const activePlayback = active
    const playbackGeneration = generation
    player.preload = 'none'
    audio.current = player
    const ended = () => setActive(null)
    const failed = () => {
      if (active.current?.kind === 'file') {
        setActive(null)
        setMessage(unavailable)
      }
    }
    const hidden = () => {
      if (document.visibilityState === 'hidden') stop()
    }
    player.addEventListener('ended', ended)
    player.addEventListener('error', failed)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      playbackGeneration.current++
      player.pause()
      if (activePlayback.current?.kind === 'voice' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
      activePlayback.current = null
      player.removeEventListener('ended', ended)
      player.removeEventListener('error', failed)
      document.removeEventListener('visibilitychange', hidden)
      audio.current = null
    }
  }, [])

  const currentSrc = manifest?.[current.id]?.src
  const nextSrc = next ? manifest?.[next.id]?.src : undefined
  useEffect(() => {
    if (settings.readAloud === 'off') return
    const controller = new AbortController()
    for (const src of new Set([currentSrc, nextSrc].filter((value): value is string => !!value))) {
      void fetch(audioUrl(src), { cache: 'force-cache', signal: controller.signal })
        .then(response => {
          if (!response.ok) throw new Error('Audio preload failed')
          return response.arrayBuffer()
        })
        .catch(() => {
          if (!controller.signal.aborted && src === currentSrc) setMessage(unavailable)
        })
    }
    return () => controller.abort()
  }, [currentSrc, nextSrc, settings.readAloud])

  function play(item: ChantItem) {
    stop()
    setMessage('')
    const token = generation.current
    const src = manifest?.[item.id]?.src
    try {
      if (src && audio.current) {
        const player = audio.current
        player.src = audioUrl(src)
        player.volume = settings.audioVolume
        player.playbackRate = settings.audioRate
        setActive({ id: item.id, kind: 'file', paused: false })
        void player.play().catch(() => {
          if (generation.current === token) {
            setActive(null)
            setMessage(unavailable)
          }
        })
      } else if (manifest && voice && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(item.ttsText ?? item.name)
        utterance.voice = voice
        utterance.lang = voice.lang
        utterance.volume = settings.audioVolume
        utterance.rate = settings.audioRate
        utterance.onend = () => { if (generation.current === token) setActive(null) }
        utterance.onerror = () => {
          if (generation.current === token) {
            setActive(null)
            setMessage(unavailable)
          }
        }
        setActive({ id: item.id, kind: 'voice', paused: false })
        window.speechSynthesis.speak(utterance)
      } else {
        setMessage(unavailable)
      }
    } catch {
      if (generation.current === token) {
        setActive(null)
        setMessage(unavailable)
      }
    }
  }

  function toggle() {
    const playing = active.current
    if (!playing || playing.id !== current.id) {
      play(current)
    } else if (!playing.paused) {
      if (playing.kind === 'file') audio.current?.pause()
      else window.speechSynthesis.pause()
      setActive({ ...playing, paused: true })
    } else {
      if (playing.kind === 'file' && audio.current) {
        const token = generation.current
        void audio.current.play().catch(() => {
          if (generation.current === token) {
            setActive(null)
            setMessage(unavailable)
          }
        })
      } else if (playing.kind === 'voice') window.speechSynthesis.resume()
      setActive({ ...playing, paused: false })
    }
  }

  return {
    current: { ...current, audio: currentSrc ? { src: currentSrc } : undefined },
    available: !!currentSrc || (!!manifest && !!voice),
    playing: playback?.id === current.id && !playback.paused,
    message: message || (manifest && !currentSrc && !voice ? unavailable : ''),
    play,
    toggle,
  }
}

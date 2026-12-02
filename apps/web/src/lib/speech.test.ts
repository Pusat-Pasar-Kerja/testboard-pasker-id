import { afterEach, describe, expect, it, vi } from 'vitest'
import { readableText, speak, speechPieces, stopSpeaking } from './speech'

/** A stand-in for the browser's voices: records what would be said. */
function fakeVoices() {
  const said: { text: string; lang: string }[] = []
  class Utterance {
    lang = ''
    rate = 1
    voice: unknown = null
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(public text: string) {}
  }
  const synth = {
    speak: vi.fn((u: Utterance) => said.push({ text: u.text, lang: u.lang })),
    cancel: vi.fn(),
    getVoices: () => [{ lang: 'id-ID', name: 'Suara Indonesia' }],
  }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  return { said, synth }
}

afterEach(() => {
  stopSpeaking()
  vi.unstubAllGlobals()
})

describe('reading aloud', () => {
  it('reads in short pieces, in the interface language', () => {
    const { said } = fakeVoices()
    const text = `${'Kalimat pertama yang cukup panjang untuk dibacakan. '.repeat(8)}Selesai.`
    expect(speak(text, 'id')).toBe(true)
    expect(said.length).toBeGreaterThan(1)
    expect(said.every((s) => s.text.length <= 220 && s.lang === 'id-ID')).toBe(true)
    expect(said.map((s) => s.text).join(' ')).toBe(text.trim())
  })

  it('cuts one very long sentence at its commas', () => {
    const pieces = speechPieces(`${'satu, dua, tiga, empat, lima, '.repeat(20)}enam.`, 120)
    expect(pieces.every((p) => p.length <= 120)).toBe(true)
    expect(pieces.join(' ').replace(/\s+/g, ' ')).toContain('enam.')
  })

  it('pauses after every line, as people see the page', () => {
    const main = document.createElement('main')
    main.innerText = 'Ringkasan\nSkenario sudah dicoba\n12'
    expect(readableText(main)).toBe('Ringkasan. Skenario sudah dicoba. 12.')
  })

  it('says so when the browser has no voices', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    expect(speak('Halo.', 'id')).toBe(false)
  })
})

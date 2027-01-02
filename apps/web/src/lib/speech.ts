import { useSyncExternalStore } from 'react'

/**
 * "Bacakan": reads text aloud with the device's own voices (Web Speech API), in the interface
 * language. Nothing is sent anywhere. Long texts are read in short pieces, because some
 * browsers stop a single long utterance after about fifteen seconds.
 */
let speaking = false
const listeners = new Set<() => void>()
const notify = () => {
  for (const listener of listeners) listener()
}
const setSpeaking = (value: boolean) => {
  if (speaking === value) return
  speaking = value
  notify()
}

export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  )
}

/** Sentences joined into pieces of at most about `max` characters. */
export function speechPieces(text: string, max = 220): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/([.!?…:;]) /g, '$1\n')
    .split('\n')
    .filter(Boolean)
  const pieces: string[] = []
  let current = ''
  const push = (piece: string) => {
    // A very long sentence is cut at its commas, then at its spaces.
    if (piece.length <= max) return pieces.push(piece)
    let rest = piece
    while (rest.length > max) {
      const cut = Math.max(rest.lastIndexOf(', ', max), rest.lastIndexOf(' ', max))
      const at = cut > max / 3 ? cut + 1 : max
      pieces.push(rest.slice(0, at).trim())
      rest = rest.slice(at).trim()
    }
    if (rest) pieces.push(rest)
  }
  for (const sentence of sentences) {
    if (current && current.length + sentence.length + 1 > max) {
      push(current)
      current = sentence
    } else current = current ? `${current} ${sentence}` : sentence
  }
  if (current) push(current)
  return pieces
}

/** The text of an element as people see it: every line ends with a pause. */
export function readableText(element: HTMLElement): string {
  const text = element.innerText ?? element.textContent ?? ''
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/[.!?…:;]$/.test(line) ? line : `${line}.`))
    .join(' ')
}

/** What to read: the selected text, else the main part of the page. */
export function textToRead(selected?: string): string {
  const chosen = selected?.trim() || window.getSelection()?.toString().trim()
  if (chosen) return chosen
  const main = document.getElementById('main') ?? document.querySelector('main') ?? document.body
  return readableText(main)
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
  setSpeaking(false)
}

/** Reads the text aloud; false when the browser cannot. */
export function speak(text: string, language: 'id' | 'en'): boolean {
  if (!canSpeak()) return false
  const pieces = speechPieces(text)
  if (pieces.length === 0) return false
  stopSpeaking()
  const synth = window.speechSynthesis
  const lang = language === 'id' ? 'id-ID' : 'en-GB'
  const voice = synth
    .getVoices()
    .find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(language))
  pieces.forEach((piece, index) => {
    const utterance = new window.SpeechSynthesisUtterance(piece)
    utterance.lang = lang
    if (voice) utterance.voice = voice
    // A little slower than normal: easier to follow for older readers.
    utterance.rate = 0.95
    if (index === pieces.length - 1) utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    synth.speak(utterance)
  })
  setSpeaking(true)
  return true
}

export function useSpeaking(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => speaking,
    () => false,
  )
}

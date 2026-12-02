import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The link preview card lives in index.html, its pictures in public/ (drawn by
// scripts/make-share-image.mjs). Plain paths: Vite rewrites new URL(..., import.meta.url).
const web = join(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(join(web, 'index.html'), 'utf8')

/** Format, size and weight of a PNG or JPEG in public/. */
function picture(name: string) {
  const file = join(web, 'public', name)
  const data = readFileSync(file)
  const bytes = statSync(file).size
  if (data[0] === 0x89) {
    return { kind: 'PNG', width: data.readUInt32BE(16), height: data.readUInt32BE(20), bytes }
  }
  // JPEG: walk the markers to the frame header, which holds height then width.
  let at = 2
  while (at < data.length) {
    const marker = data[at + 1] ?? 0
    if (marker >= 0xc0 && marker <= 0xc2) {
      return {
        kind: 'JPEG',
        width: data.readUInt16BE(at + 7),
        height: data.readUInt16BE(at + 5),
        bytes,
      }
    }
    at += 2 + data.readUInt16BE(at + 2)
  }
  return { kind: 'unknown', width: 0, height: 0, bytes }
}

describe('link preview card (WhatsApp, Telegram, Facebook, LinkedIn, X)', () => {
  it('has a title, a description and a picture with a full address', () => {
    for (const tag of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:image']) {
      expect(html).toContain(`property="${tag}"`)
    }
    // %SITE_URL% becomes https://<domain>/testboard/ at build time (vite.config.ts).
    expect(html).toContain('content="%SITE_URL%og-image.jpg"')
    expect(html).toContain('property="og:image:type" content="image/jpeg"')
    expect(html).toContain('property="og:image:width" content="1200"')
    expect(html).toContain('property="og:image:height" content="630"')
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html).toContain('<title>TestBoard Pasker ID</title>')
    // Every page shares this file: an og:url would turn every shared link into the home page.
    expect(html).not.toContain('property="og:url"')
  })

  it('ships a picture every app accepts: JPEG, 1200 x 630, well under 300 KB', () => {
    const image = picture('og-image.jpg')
    expect(image.kind).toBe('JPEG')
    expect([image.width, image.height]).toEqual([1200, 630])
    expect(image.bytes).toBeLessThan(300 * 1024)
  })

  it('ships the phone icon', () => {
    const icon = picture('apple-touch-icon.png')
    expect(icon.kind).toBe('PNG')
    expect([icon.width, icon.height]).toEqual([180, 180])
    expect(html).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"')
  })
})

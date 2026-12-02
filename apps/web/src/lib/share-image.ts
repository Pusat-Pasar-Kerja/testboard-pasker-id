import { SHARE_IMAGE } from '@testboard/shared'

export interface ShareImageText {
  title: string
  /** Fase and dates, one line. */
  subtitle: string
  /** e.g. "Pusat Pasar Kerja · Kementerian Ketenagakerjaan". */
  footer: string
  badge: string
}

/** Lines of at most `max` pixels wide, at most `lines` lines (the last one shortened). */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const out: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= max || !line) {
      line = next
      continue
    }
    out.push(line)
    line = word
    if (out.length === lines) break
  }
  if (out.length < lines && line) out.push(line)
  if (out.length === lines && words.join(' ') !== out.join(' ')) {
    let last = out[lines - 1] ?? ''
    while (last && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1)
    out[lines - 1] = `${last.trimEnd()}…`
  }
  return out
}

/**
 * The preview picture of a UAT link (ADR 0024): 1200 x 630, the TestBoard colours and mark,
 * the UAT name in large type. Drawn in the browser with the site's own font, saved as JPEG.
 */
export async function drawShareImage(
  canvas: HTMLCanvasElement,
  text: ShareImageText,
): Promise<Blob | null> {
  const { width: W, height: H } = SHARE_IMAGE
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  try {
    await Promise.all([
      document.fonts?.load('700 64px "Inter Variable"'),
      document.fonts?.load('500 30px "Inter Variable"'),
    ])
  } catch {
    // The system font is used.
  }
  const font = (weight: number, size: number) =>
    `${weight} ${size}px "Inter Variable", Inter, "Segoe UI", Roboto, sans-serif`

  const background = ctx.createLinearGradient(0, 0, W, H)
  background.addColorStop(0, '#0e2c4b')
  background.addColorStop(0.55, '#15406a')
  background.addColorStop(1, '#1f6cbc')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)
  // Soft rings in the corner, like the website's headers.
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'
  ctx.lineWidth = 40
  for (const r of [180, 300]) {
    ctx.beginPath()
    ctx.arc(W - 40, H - 20, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // The mark: a thick open circle and a teal dot.
  const mx = 104
  const my = 104
  ctx.lineCap = 'round'
  ctx.lineWidth = 14
  ctx.strokeStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(mx, my, 30, Math.PI * 0.05, Math.PI * 1.55)
  ctx.stroke()
  ctx.fillStyle = '#10a493'
  ctx.beginPath()
  ctx.arc(mx + 26, my - 22, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'alphabetic'
  ctx.font = font(800, 40)
  ctx.fillText('Test', 156, 112)
  const testWidth = ctx.measureText('Test').width
  ctx.font = font(400, 40)
  ctx.fillText('Board', 156 + testWidth, 112)
  ctx.font = font(600, 16)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.fillText('oleh PASKER ID', 158, 136)

  // Badge.
  ctx.font = font(700, 24)
  const badgeWidth = ctx.measureText(text.badge).width + 40
  ctx.fillStyle = '#10a493'
  ctx.beginPath()
  ctx.roundRect(72, 196, badgeWidth, 48, 24)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillText(text.badge, 92, 229)

  // Title.
  ctx.font = font(800, 64)
  ctx.fillStyle = '#ffffff'
  const title = wrap(ctx, text.title, W - 160, 3)
  title.forEach((line, i) => ctx.fillText(line, 72, 330 + i * 76))
  const afterTitle = 330 + (title.length - 1) * 76

  ctx.font = font(500, 30)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  const subtitle = wrap(ctx, text.subtitle, W - 160, 1)[0] ?? ''
  ctx.fillText(subtitle, 72, Math.min(afterTitle + 64, H - 110))

  ctx.font = font(600, 24)
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillText(text.footer, 72, H - 56)

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
}

/** A QR code (SVG on the page) as a PNG for posters: drawn at a fixed, printable size. */
export async function svgToPng(svg: SVGSVGElement, size = 1024): Promise<Blob | null> {
  const markup = new XMLSerializer().serializeToString(svg)
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(image, 0, 0, size, size)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

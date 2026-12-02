import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Files sent from the public report form have no account behind them. When the server
 * receives one it hands back a proof (an HMAC of the project and file), and the report may
 * only attach files whose proof matches, so nobody attaches someone else's photo by guessing
 * its number. The key lives only in this process: a restart just means sending the photo again.
 */
const KEY = randomBytes(32)

export function claimFor(projectId: string, fileId: string): string {
  return createHmac('sha256', KEY).update(`${projectId}:${fileId}`).digest('base64url')
}

export function claimMatches(projectId: string, fileId: string, claim: string): boolean {
  const expected = Buffer.from(claimFor(projectId, fileId))
  const given = Buffer.from(claim)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

/** Files from one device: at most 30 an hour, enough for a few reports with photos. */
const uploads = new Map<string, number[]>()

export function allowPublicUpload(ip: string, count: number, now = Date.now()): boolean {
  const hour = 60 * 60 * 1000
  const times = (uploads.get(ip) ?? []).filter((t) => now - t < hour)
  if (times.length + count > 30) {
    uploads.set(ip, times)
    return false
  }
  for (let i = 0; i < count; i += 1) times.push(now)
  uploads.set(ip, times)
  if (uploads.size > 5000) {
    for (const [key, list] of uploads) if (list.every((t) => now - t >= hour)) uploads.delete(key)
  }
  return true
}

import { crc32, zipDosTime, zipEndRecord, zipEntryHeaders } from '@testboard/shared'
import { deflateRawSync } from 'node:zlib'

export interface ZipSource {
  /** Path inside the ZIP, with forward slashes. */
  name: string
  /** Read when the entry is written, so only one file is in memory at a time. */
  load: () => Promise<Uint8Array | null>
  /** Compress text and workbooks; photos and PDFs are compressed already. */
  compress?: boolean
}

const MAX_ZIP_BYTES = 0xffff_ffff
const MAX_ENTRIES = 0xffff

/** Keeps entry names unique: "foto.jpg", "foto (2).jpg", ... */
function uniqueName(name: string, taken: Set<string>): string {
  if (!taken.has(name.toLowerCase())) {
    taken.add(name.toLowerCase())
    return name
  }
  const dot = name.lastIndexOf('.')
  const slash = name.lastIndexOf('/')
  const [stem, ext] = dot > slash + 1 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
  for (let n = 2; ; n += 1) {
    const candidate = `${stem} (${n})${ext}`
    if (!taken.has(candidate.toLowerCase())) {
      taken.add(candidate.toLowerCase())
      return candidate
    }
  }
}

async function* zipChunks(
  sources: AsyncIterable<ZipSource> | Iterable<ZipSource>,
): AsyncGenerator<Uint8Array> {
  const encoder = new TextEncoder()
  const dos = zipDosTime(new Date())
  const centrals: Uint8Array[] = []
  const taken = new Set<string>()
  let offset = 0
  for await (const source of sources) {
    const data = await source.load()
    if (!data) continue
    if (centrals.length >= MAX_ENTRIES) throw new Error('ZIP_TOO_MANY_ENTRIES')
    let body = data
    let method: 0 | 8 = 0
    if (source.compress) {
      const packed = deflateRawSync(data)
      if (packed.length < data.length) {
        body = packed
        method = 8
      }
    }
    const { local, central } = zipEntryHeaders({
      name: encoder.encode(uniqueName(source.name, taken)),
      crc: crc32(data),
      size: data.length,
      storedSize: body.length,
      method,
      dos,
      offset,
    })
    if (offset + local.length + body.length > MAX_ZIP_BYTES) throw new Error('ZIP_TOO_LARGE')
    yield local
    yield body
    centrals.push(central)
    offset += local.length + body.length
  }
  let centralSize = 0
  for (const central of centrals) {
    centralSize += central.length
    yield central
  }
  yield zipEndRecord(centrals.length, centralSize, offset)
}

/**
 * A ZIP sent while it is put together (ADR 0022): entries are read one at a time, so a whole
 * project's photos never sit in memory together. No ZIP64, so the file stays under 4 GB.
 */
export function zipStream(
  sources: AsyncIterable<ZipSource> | Iterable<ZipSource>,
  onError: (error: unknown) => void = () => {},
): ReadableStream<Uint8Array> {
  const chunks = zipChunks(sources)
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await chunks.next()
        if (next.done) controller.close()
        else controller.enqueue(next.value)
      } catch (error) {
        onError(error)
        controller.error(error)
      }
    },
    async cancel() {
      await chunks.return(undefined)
    },
  })
}

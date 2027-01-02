import { Fragment } from 'react'

/** A word with the slash or underscore that ties it to the next: "Usaha/", "REGION_". */
const JOINED = /([\p{L}\p{N}]+[/_])(?=[\p{L}\p{N}])/u

/**
 * Words joined without a space ("Usaha/Instansi/Lembaga", "REGION_MISMATCH") wrap after the sign
 * when the screen is narrow, not in the middle of a word. Copied text stays as it was written.
 */
export function SoftBreaks({ text }: { text: string }) {
  return text.split(JOINED).map((part, index) =>
    index % 2 === 1 ? (
      <Fragment key={index}>
        {part}
        <wbr />
      </Fragment>
    ) : (
      part
    ),
  )
}

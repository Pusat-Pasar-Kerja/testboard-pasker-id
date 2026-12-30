import { Copy, MapPin } from 'lucide-react'
import { useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { useToast } from '../ui/toast-context'
import type { GuidePrompt } from './ai-prompts'

/**
 * One ready-to-copy prompt: what it is for, where the answer goes back, and the text in a
 * read-only box. Copying falls back to selecting the text when the browser refuses access to
 * the clipboard, so Ctrl+C still works.
 */
export function PromptCard({ prompt }: { prompt: GuidePrompt }) {
  const { t } = useTranslation()
  const toast = useToast()
  const box = useRef<HTMLTextAreaElement>(null)
  const titleId = useId()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt.text)
      toast.show(t('guide.ai.copied'))
    } catch {
      box.current?.focus()
      box.current?.select()
      toast.show(t('guide.ai.copyManual'))
    }
  }

  return (
    <article aria-labelledby={titleId} className="rounded-2xl border border-line bg-surface p-5">
      <h4 id={titleId} className="text-lg font-semibold text-brand-800">
        {prompt.title}
      </h4>
      <p className="mt-1 text-ink-muted">{prompt.use}</p>
      <p className="mt-2 flex gap-2 text-sm">
        <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-700" />
        <span>
          <span className="font-semibold">{t('guide.ai.where')}:</span> {prompt.where}
        </span>
      </p>
      <textarea
        ref={box}
        readOnly
        value={prompt.text}
        rows={10}
        spellCheck={false}
        aria-label={t('guide.ai.promptLabel', { title: prompt.title })}
        className="mt-3 block w-full resize-y rounded-xl border border-line bg-canvas p-3 font-mono text-sm leading-relaxed text-ink"
      />
      <Button className="mt-3" icon={Copy} onClick={() => void copy()}>
        {t('guide.ai.copy')}
      </Button>
    </article>
  )
}

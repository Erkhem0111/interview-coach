'use client'
import { useTranslations } from 'next-intl'
import type { TranscriptMessage } from '@/types'

export function QuestionFeedback({
  messages,
  sample,
}: {
  messages: TranscriptMessage[]
  sample: string
}) {
  const t = useTranslations('results')
  const questions = messages.filter((message) => message.role === 'ai')
  return (
    <section className="card p-6">
      <h2 className="text-lg font-bold">{t('questions')}</h2>
      <div className="mt-4 flex flex-col">
        {questions.map((question, index) => {
          const position = messages.findIndex((item) => item.id === question.id)
          const answer = messages.slice(position + 1).find((item) => item.role === 'user')
          const next = messages.slice(position + 1).findIndex((item) => item.role === 'ai')
          const isAnswer = answer && (next === -1 || messages.indexOf(answer) < position + 1 + next)
          return (
            <details key={question.id} className="border-b border-border py-4 last:border-0">
              <summary className="cursor-pointer font-semibold">
                {index + 1}. {question.text}
              </summary>
              <div className="mt-4 grid gap-4 text-sm leading-6 sm:grid-cols-2">
                <div>
                  <p className="font-semibold">{t('answer')}</p>
                  <p className="mt-1 text-muted-foreground">
                    {isAnswer && answer.text ? answer.text : '—'}
                  </p>
                  <p className="mt-4 font-semibold">{t('sample')}</p>
                  <p className="mt-1 text-muted-foreground">{sample}</p>
                </div>
                <div>
                  <p className="font-semibold text-primary">{t('strength')}</p>
                  <p className="mt-1 text-muted-foreground">{t('strengthText')}</p>
                  <p className="mt-3 font-semibold">{t('improve')}</p>
                  <p className="mt-1 text-muted-foreground">{t('improveText')}</p>
                </div>
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}

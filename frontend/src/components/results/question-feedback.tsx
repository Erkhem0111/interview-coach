'use client'
import { useTranslations } from 'next-intl'
import type { AnswerResult } from '@/lib/api'
import { STAR_KEYS, starOf } from '@/lib/results'

function Dots({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-1" aria-label={`${value} / 2`}>
      {[0, 1].map((i) => (
        <span key={i} className={`h-2.5 w-6 rounded ${i < value ? 'bg-primary' : 'bg-secondary'}`} />
      ))}
    </span>
  )
}

export function QuestionFeedback({ answers }: { answers: AnswerResult[] }) {
  const t = useTranslations('results')
  return (
    <section className="card p-6">
      <h2 className="text-lg font-bold">{t('questions')}</h2>
      <div className="mt-4 flex flex-col">
        {answers.map((item, index) => {
          const star = starOf(item)
          const error = item.evaluation && 'error' in item.evaluation ? item.evaluation.error : null
          return (
            <details key={index} className="border-b border-border py-4 last:border-0">
              <summary className="cursor-pointer font-semibold">
                {index + 1}. {item.question}
                {star && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {star.total} / {star.max_total}
                  </span>
                )}
              </summary>
              <div className="mt-4 grid gap-5 text-sm leading-6 lg:grid-cols-2">
                <div>
                  <p className="font-semibold">{t('yourAnswer')}</p>
                  <p className="mt-1 text-muted-foreground">{item.stt.text || t('noAnswer')}</p>
                  <p className="mt-4 text-xs text-muted-foreground">
                    {t('wpm')}: {item.speech.words_per_minute} · {t('pauses')}: {item.speech.pauses}
                    {item.body_language &&
                      item.body_language.frames > 0 &&
                      ` · ${t('eyeContact')}: ${item.body_language.eye_contact_pct}%`}
                  </p>
                </div>
                <div>
                  {star ? (
                    <div className="flex flex-col gap-3">
                      {STAR_KEYS.map((key) => (
                        <div key={key}>
                          <div className="flex items-center gap-3">
                            <span className="w-36 shrink-0 font-semibold">{t(key)}</span>
                            <Dots value={star.star[key].score} />
                          </div>
                          <p className="text-muted-foreground">{star.star[key].comment}</p>
                        </div>
                      ))}
                      {star.strength && (
                        <p className="rounded-xl bg-secondary p-3">
                          <span className="font-semibold">{t('strength')}: </span>
                          {star.strength}
                        </p>
                      )}
                      <p className="rounded-xl bg-accent p-3">
                        <span className="font-semibold text-primary">{t('improve')}: </span>
                        {star.improvement}
                      </p>
                      {star.example_answer && (
                        <div className="rounded-xl border border-border p-3">
                          <p className="font-semibold">{t('exampleTitle')}</p>
                          <p className="mt-1">{star.example_answer}</p>
                          <p className="mt-2 text-xs text-muted-foreground">{t('exampleNote')}</p>
                        </div>
                      )}
                      {star.follow_up && (
                        <p className="text-muted-foreground">
                          <span className="font-semibold text-foreground">{t('followUp')}: </span>
                          {star.follow_up}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">
                      {error ? `${t('evalError')}: ${error}` : t('evalNone')}
                    </p>
                  )}
                </div>
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}

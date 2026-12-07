'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { InterviewState, TranscriptMessage, Profession, InterviewType } from '@/types'
import { roleQuestionsMn } from '@/lib/mock/role-questions.mn'
import { roleQuestionsEn } from '@/lib/mock/role-questions.en'
import { questionsMn, answerMn } from '@/lib/mock/questions.mn'
import { questionsEn, answerEn } from '@/lib/mock/questions.en'

export function useInterviewEngine(
  language: 'mn' | 'en',
  audioLevel = 0,
  profession: Profession = 'general',
  type: InterviewType = 'mixed',
) {
  const questions = useMemo(() => {
    const base = language === 'mn' ? questionsMn : questionsEn
    const role = (language === 'mn' ? roleQuestionsMn : roleQuestionsEn)[profession]
    if (type === 'behavioral') return base
    return type === 'role'
      ? [base[0], role[0], base[2], role[1], base[3], role[0], base[6], base[7]]
      : [base[0], base[1], base[2], role[0], base[3], base[4], role[1], base[7]]
  }, [language, profession, type])
  const answer = language === 'mn' ? answerMn : answerEn
  const [state, setState] = useState<InterviewState>('idle')
  const [index, setIndex] = useState(0)
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const active = useRef(false)
  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
  }, [])
  const message = useCallback(
    (role: 'ai' | 'user', text: string): TranscriptMessage => ({
      id: crypto.randomUUID(),
      role,
      text,
      timestamp: new Date().toISOString(),
    }),
    [],
  )
  const run = useCallback(
    (i: number) => {
      clear()
      if (!active.current) return
      if (i >= questions.length) {
        active.current = false
        setState('ended')
        return
      }
      setIndex(i)
      setState('processing')
      timer.current = setTimeout(() => {
        if (!active.current) return
        setTranscript((old) => [...old, message('ai', questions[i])])
        setState('aiSpeaking')
        timer.current = setTimeout(() => {
          if (!active.current) return
          setState('listening')
          const words = answer.split(' ')
          const id = crypto.randomUUID()
          let count = 0
          setTranscript((old) => [
            ...old,
            { id, role: 'user', text: '', timestamp: new Date().toISOString() },
          ])
          const stream = () => {
            if (!active.current) return
            count += 1
            setTranscript((old) =>
              old.map((item) =>
                item.id === id ? { ...item, text: words.slice(0, count).join(' ') } : item,
              ),
            )
            if (count < words.length) timer.current = setTimeout(stream, 180)
            else {
              setState('processing')
              // eslint-disable-next-line react-hooks/immutability -- рекурс: run дуудагдах үед аль хэдийн зарлагдсан. Backend холбохдоо энэ hook-ийг дахин бичнэ.
              timer.current = setTimeout(() => run(i + 1), 1400)
            }
          }
          timer.current = setTimeout(stream, 700)
        }, 3000)
      }, 900)
    },
    [answer, clear, message, questions],
  )
  const start = useCallback(() => {
    active.current = true
    setTranscript([])
    run(0)
  }, [run])
  const stop = useCallback(() => {
    active.current = false
    clear()
    setState('ended')
  }, [clear])
  const skip = useCallback(() => {
    if (active.current) run(index + 1)
  }, [index, run])
  useEffect(
    () => () => {
      active.current = false
      clear()
    },
    [clear],
  )
  return {
    state,
    transcript,
    currentQuestion: questions[index],
    progress: { current: index + 1, total: questions.length },
    start,
    stop,
    skip,
    audioLevel,
  }
}

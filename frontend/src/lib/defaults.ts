import type { InterviewSession, Settings, User } from '@/types'

export const emptyUser: User = { name: '', email: '', profession: 'general', status: 'student' }

export const defaultSettings: Settings = {
  interviewLanguage: 'mn',
  duration: 20,
  level: 'internship',
  captions: true,
  notifications: true,
  reminders: true,
  defaultMic: '',
  defaultCamera: '',
}

/** Шинэ ярилцлагын анхны тохиргоо (upload хуудас үүнийг өөрчилнө). */
export const defaultSetup: InterviewSession = {
  id: 'practice',
  date: '1970-01-01T00:00:00.000Z',
  profession: 'general',
  type: 'mixed',
  level: 'internship',
  duration: 10,
  language: 'mn',
  score: 0,
  status: 'inProgress',
}

export const professions = [
  'software',
  'marketing',
  'finance',
  'sales',
  'hr',
  'design',
  'engineering',
  'customer',
  'healthcare',
  'education',
  'law',
  'general',
] as const

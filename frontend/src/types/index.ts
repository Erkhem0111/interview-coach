import type { AnswerResult } from '@/lib/api'
export type Locale = 'mn' | 'en'
export type InterviewState = 'idle' | 'aiSpeaking' | 'thinking' | 'listening' | 'processing' | 'analyzing' | 'ended'
export type Profession =
  | 'software'
  | 'marketing'
  | 'finance'
  | 'sales'
  | 'hr'
  | 'design'
  | 'engineering'
  | 'customer'
  | 'healthcare'
  | 'education'
  | 'law'
  | 'general'
export type Level = 'internship' | 'entry' | 'junior'
export type InterviewType = 'behavioral' | 'role' | 'mixed'
export interface User {
  name: string
  email: string
  profession: Profession
  status: string
  bio?: string
  study?: string
  avatar?: string
}
export interface CVFile {
  name: string
  size: number
  skills: string[]
  education: string
  projects: string[]
  experience: string[]
}
export interface TranscriptMessage {
  id: string
  role: 'ai' | 'user'
  text: string
  timestamp: string
}
export interface InterviewSession {
  id: string
  date: string
  profession: Profession
  type: InterviewType
  level: Level
  duration: number
  language: Locale
  score: number
  status: 'completed' | 'inProgress'
  transcript?: TranscriptMessage[]
  answers?: AnswerResult[]
}
export interface CVIssue {
  severity: 'critical' | 'warning' | 'suggestion'
  original: string
  suggestion: string
}
export interface Feedback {
  overall: number
  scores: { key: string; score: number; comment: string }[]
  issues: CVIssue[]
  transcript: TranscriptMessage[]
}
export interface Settings {
  interviewLanguage: Locale
  duration: number
  level: Level
  captions: boolean
  notifications: boolean
  reminders: boolean
  defaultMic: string
  defaultCamera: string
}

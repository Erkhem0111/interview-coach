import { z } from 'zod'
export const professionSchema = z.enum([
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
])
export const levelSchema = z.enum(['internship', 'entry', 'junior'])
export const interviewTypeSchema = z.enum(['behavioral', 'role', 'mixed'])
export const userSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  profession: professionSchema,
  status: z.string(),
  bio: z.string().optional(),
  study: z.string().optional(),
  avatar: z.string().optional(),
})
export const cvFileSchema = z.object({
  name: z.string(),
  size: z.number(),
  skills: z.array(z.string()),
  education: z.string(),
  projects: z.array(z.string()),
  experience: z.array(z.string()),
})
export const transcriptMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['ai', 'user']),
  text: z.string(),
  timestamp: z.string(),
})
export const sessionSchema = z.object({
  id: z.string(),
  date: z.string(),
  profession: professionSchema,
  type: interviewTypeSchema,
  level: levelSchema,
  duration: z.number(),
  language: z.enum(['mn', 'en']),
  score: z.number().min(0).max(100),
  status: z.enum(['completed', 'inProgress']),
  transcript: z.array(transcriptMessageSchema).optional(),
})
export const cvIssueSchema = z.object({
  severity: z.enum(['critical', 'warning', 'suggestion']),
  original: z.string(),
  suggestion: z.string(),
})
export const feedbackSchema = z.object({
  overall: z.number().min(0).max(100),
  scores: z.array(z.object({ key: z.string(), score: z.number(), comment: z.string() })),
  issues: z.array(cvIssueSchema),
  transcript: z.array(transcriptMessageSchema),
})
export const settingsSchema = z.object({
  interviewLanguage: z.enum(['mn', 'en']),
  duration: z.number(),
  level: levelSchema,
  captions: z.boolean(),
  notifications: z.boolean(),
  reminders: z.boolean(),
  defaultMic: z.string(),
  defaultCamera: z.string(),
})
export const authSchema = z.object({ email: z.email(), password: z.string().min(8) })

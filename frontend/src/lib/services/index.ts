import { sessions } from '@/lib/mock/data'
import type { CVFile, InterviewSession, User } from '@/types'
const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 600))
export async function getSessions(): Promise<InterviewSession[]> {
  await delay()
  return sessions
}
export async function authenticate(email: string, name?: string): Promise<User> {
  await delay()
  return { name: name || email.split('@')[0], email, profession: 'general', status: 'student' }
}
export async function analyzeCV(file: File): Promise<CVFile> {
  await delay()
  return {
    name: file.name,
    size: file.size,
    skills: ['Communication', 'Teamwork', 'Research', 'Microsoft Office'],
    education: 'National University of Mongolia',
    projects: ['University team project'],
    experience: ['Volunteer experience'],
  }
}
export async function generateFeedback(): Promise<void> {
  await delay()
}

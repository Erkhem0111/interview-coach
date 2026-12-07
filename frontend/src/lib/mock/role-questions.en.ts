import type { Profession } from '@/types'
export const roleQuestionsEn: Record<Profession, [string, string]> = {
  software: [
    'How would you approach finding and fixing an unfamiliar software bug?',
    'Tell me about a technical project and a decision you made.',
  ],
  marketing: [
    'How would you learn what motivates an unfamiliar audience?',
    'How would you measure whether a small campaign was successful?',
  ],
  finance: [
    'How would you check a spreadsheet for errors before sharing it?',
    'Explain a financial concept you learned using a simple example.',
  ],
  sales: [
    'How would you learn what a potential customer needs?',
    'How would you respond when a customer is unsure about an offer?',
  ],
  hr: [
    'How would you make a new colleague feel welcome?',
    'How would you handle confidential information in a team?',
  ],
  design: [
    'How would you learn about the people using a design?',
    'Tell me how feedback changed a design or creative project.',
  ],
  engineering: [
    'How would you approach an unfamiliar engineering problem safely?',
    'Tell me about a time you tested and improved an idea.',
  ],
  customer: [
    'How would you help a customer who is frustrated?',
    'What would you do if you did not know the answer to a customer question?',
  ],
  healthcare: [
    'How would you communicate clearly with a worried patient?',
    'How would you respond when you are unsure about a procedure?',
  ],
  education: [
    'How would you explain a difficult topic to a learner?',
    'How would you adapt if a student did not understand your explanation?',
  ],
  law: [
    'How would you research an unfamiliar legal issue?',
    'How would you explain a complex document in clear language?',
  ],
  general: [
    'How would you approach an unfamiliar task in this role?',
    'What would you do to learn quickly during your first month?',
  ],
}

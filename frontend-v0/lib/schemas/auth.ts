import { z } from 'zod'
import { professionSchema } from './index'
const formFields = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  remember: z.boolean(),
  name: z.string().max(100),
  confirm: z.string(),
  profession: professionSchema,
  status: z.enum(['student', 'graduate', 'intern']),
})
export const authFormSchema = (signup: boolean) =>
  formFields.superRefine((value, context) => {
    if (!signup) return
    if (value.name.trim().length < 2)
      context.addIssue({ code: 'custom', path: ['name'], message: 'invalid' })
    if (value.password !== value.confirm)
      context.addIssue({ code: 'custom', path: ['confirm'], message: 'mismatch' })
  })
export type SignupValues = z.infer<typeof formFields>

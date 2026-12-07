import enNav from './en/nav.json'
import enDashboard from './en/dashboard.json'
import enCommon from './en/common.json'
import enProfession from './en/profession.json'
import enTypes from './en/types.json'
import enUpload from './en/upload.json'
import enInterview from './en/interview.json'
import enResults from './en/results.json'
import enHistory from './en/history.json'
import enSettings from './en/settings.json'
import enAuth from './en/auth.json'
import mnNav from './mn/nav.json'
import mnDashboard from './mn/dashboard.json'
import mnCommon from './mn/common.json'
import mnProfession from './mn/profession.json'
import mnTypes from './mn/types.json'
import mnUpload from './mn/upload.json'
import mnInterview from './mn/interview.json'
import mnResults from './mn/results.json'
import mnHistory from './mn/history.json'
import mnSettings from './mn/settings.json'
import mnAuth from './mn/auth.json'
export const enMessages = {
  ...enNav,
  ...enDashboard,
  ...enCommon,
  ...enProfession,
  ...enTypes,
  ...enUpload,
  ...enInterview,
  ...enResults,
  ...enHistory,
  ...enSettings,
  ...enAuth,
}
export const mnMessages = {
  ...mnNav,
  ...mnDashboard,
  ...mnCommon,
  ...mnProfession,
  ...mnTypes,
  ...mnUpload,
  ...mnInterview,
  ...mnResults,
  ...mnHistory,
  ...mnSettings,
  ...mnAuth,
}
export function getMessages(locale: 'mn' | 'en') {
  if (locale === 'en') return enMessages
  return Object.fromEntries(
    Object.entries(enMessages).map(([key, value]) => [
      key,
      { ...value, ...mnMessages[key as keyof typeof mnMessages] },
    ]),
  ) as typeof enMessages
}

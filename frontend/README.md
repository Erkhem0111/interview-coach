# frontend — Ярилцлагын AI дасгалжуулагч (Next.js)

Next.js 16 (App Router) + Tailwind v4 + shadcn + next-intl (MN/EN). UI-г v0 дээр зохиосон.

## Ажиллуулах

```bash
cd frontend
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:8000
npm ci
npm run dev                     # http://localhost:3000  (→ /mn)
npm run lint && npm run build   # PR нээхээс өмнө
```

## Бүтэц

```
src/
  app/[locale]/(auth|app)/   хуудсууд: login, dashboard, upload, interview/[id], results/[id], history, settings
  components/                UI: auth, dashboard, interview, results, history, settings, layout, ui (shadcn)
  hooks/                     useInterviewEngine, useMediaStream, useAudioLevel, useBodyLanguage ...
  lib/                       api.ts (backend), bodyLanguage.ts (MediaPipe + дүрэм), i18n.ts, mock/, services/
  messages/{mn,en}/          орчуулга (next-intl)
  types/                     хуваалцсан төрлүүд
```

## Дүрэм
- Видео серверт илгээхгүй. MediaPipe browser дотор ажиллаж зөвхөн тоон үр дүн явуулна.
- Хэрэглэгчид харагдах бүх текст монгол (EN нь нэмэлт орчуулга).
- Next.js-ийн API өөрчлөгдсөн байж болно: код бичихээс өмнө `node_modules/next/dist/docs/`-ийг уншина.

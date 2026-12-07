# frontend-v0 — UI прототип (v0)

v0.app дээр үүсгэсэн **зөвхөн frontend** UI прототип. Үндсэн `frontend/`-ийг орлохгүй,
дизайн, хэрэглэгчийн урсгалыг харах, дараа нь хэсэг хэсгээр нь `frontend/` руу шилжүүлэхэд зориулсан.

- v0 chat: https://v0.app/chat/bLu2q2dTlhM
- Backend-тэй холбогдоогүй. Бүх өгөгдөл `lib/mock/*`, `lib/services/*` (хуурамч delay-тэй).
- `frontend/`-ээс ялгаатай: pnpm, `src/` хавтасгүй, next-intl (MN/EN), shadcn.

## Хуудсууд

`/[locale]/login`, `signup`, `dashboard`, `upload` (CV + тохиргоо), `interview/[id]`
(video call маягийн өрөө, камер, дууны түвшин, транскрипт), `results/[id]`, `history`, `settings`.

## Ажиллуулах

```bash
cd frontend-v0
pnpm install
pnpm dev        # http://localhost:3000/mn/dashboard
```

## Мэдэгдэж буй дутагдал

- 180 мөрөөс хэтэрсэн 4 файл: `auth-page`, `upload-page`, `history-page`, `settings-page`.
  v0 кодыг нэг мөрөнд шахаж бичсэн байсныг Prettier-ээр форматласны дараа илэрсэн. Жижиг component болгон хуваах хэрэгтэй.
- `public/interviewer.png` (3D AI interviewer зураг) байхгүй, placeholder харагдана.
- CI энэ хавтсыг шалгахгүй (зөвхөн `frontend/`, `backend/`).

## `frontend/` руу шилжүүлэх санаа

`hooks/useInterviewEngine.ts`-ийн mock хэрэгжүүлэлтийг `frontend/src/lib/api.ts`
(`getQuestions`, `speak`, `submitAnswer`) болон MediaPipe `useBodyLanguage`-тэй холбож болно.
Interface (`state`, `transcript`, `start/stop/skip`) нь хэвээрээ үлдэнэ.

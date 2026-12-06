# Frontend (Next.js) — Гишүүн 5

```bash
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev                  # http://localhost:3000
```

- `src/components/Practice.tsx` — асуулт → TTS → камерын бичлэг → `/answer` → тайлан
- `src/components/ResultCard.tsx` — үнэлгээ, ярианы хэмжүүр, биеийн хэлэмж
- `src/lib/api.ts` — backend-тэй харилцах функцууд (docs/api.md-тэй таарна)

Backend-ийг `USE_MOCKS=true` горимоор асаавал загваргүйгээр бүх дэлгэцээ хөгжүүлж болно.

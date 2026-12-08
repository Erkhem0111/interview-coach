# Байршуулалт (CP2)

```
Хэрэглэгчийн browser ──► Vercel (frontend, Next.js)
                              │  NEXT_PUBLIC_API_URL
                              ▼
                        Railway (backend, Docker: FastAPI + Whisper + MMS-TTS + Silero)
                              │  DATABASE_URL
                              ▼
                        Neon (Postgres)            Gemini API (GEMINI_API_KEY)
```

Frontend, backend хоёрыг **өөр өөр** газар байрлуулна. Backend нь Whisper, TTS загвартай (RAM ~3 GB) тул Vercel дээр багтахгүй.

## 1. Backend → Railway
1. railway.com дээр GitHub-аар нэвтэрч **New Project → Deploy from GitHub repo** → энэ repo-г сонго.
2. Service-ийн **Settings → Root Directory** = `backend` (Railway `backend/Dockerfile`-ийг автоматаар олно). Deploy хийх branch-аа сонго.
3. **Settings → Networking → Generate Domain**: `https://xxxx.up.railway.app` хаяг гарна. **Healthcheck Path** = `/health`.
4. **Volumes → New Volume**, Mount path = `/data`. (Загваруудыг deploy бүрт дахин татахгүй.)
5. **Variables** (бүгдийг Railway дээр тохируулна, git-д ОРУУЛАХГҮЙ):

| Хувьсагч | Утга |
| --- | --- |
| `USE_MOCKS` | `false` |
| `DATABASE_URL` | Neon-ий `postgresql://...` холбоос |
| `JWT_SECRET` | `python -c "import secrets; print(secrets.token_hex(32))"`-ийн гаралт. **Заавал**, үгүй бол deploy бүрт бүгд logout болно |
| `GEMINI_API_KEY` | Gemini түлхүүр |
| `LLM_MODEL`, `LLM_FALLBACK_MODEL` | `gemini-3.5-flash`, `gemini-3.5-flash-lite` |
| `STT_MODEL`, `TTS_BACKEND` | `Blgn94/whisper-small-mn-v3`, `mms` |
| `GOOGLE_CLIENT_ID` | Google Client ID |
| `CORS_ORIGINS` | Vercel-ийн хаяг, жишээ нь `https://interview-coach.vercel.app` (таслалаар олон хаяг болно) |
| `REQUIRE_AUTH` | `true` |

6. Эхний ачаалалт ~3–5 минут (image + загвар татна). `https://xxxx.up.railway.app/health` нээгдэхэд `{"status":"ok","mocks":false,...}` гарна.

## 2. Frontend → Vercel
1. vercel.com → **Add New Project** → энэ repo. **Root Directory** = `frontend`. Framework: Next.js (автоматаар).
2. **Environment Variables**:
   - `NEXT_PUBLIC_API_URL` = Railway-ийн хаяг (`https://xxxx.up.railway.app`, төгсгөлд `/` байхгүй)
   - `NEXT_PUBLIC_GOOGLE_CLIENT_ID` = Google Client ID
3. Deploy. Гарсан Vercel хаягийг Railway-ийн `CORS_ORIGINS`-д нэмж, backend-ийг redeploy хийнэ.

## 3. Google нэвтрэлт
Google Cloud Console → Google Auth Platform → Clients → таны Web client → **Authorized JavaScript origins**-д Vercel хаягийг нэм (`https://interview-coach.vercel.app`).

## 4. Байршуулсны дараа шалгах
- [ ] `/health` → `mocks: false`
- [ ] Бүртгүүлэх, нэвтрэх, Google-ээр нэвтрэх
- [ ] Нэг ярилцлага: асуулт дуугарах, хариулах, үр дүн гарах
- [ ] Үр дүнгийн хуудсыг refresh хийгээд өгөгдөл үлдэж байгааг харах
- [ ] Browser-ийн камер, микрофон зөвхөн **HTTPS** дээр ажиллана (Vercel HTTPS тул асуудалгүй)

## Мэдэх хэрэгтэй
- **Зардал:** Railway Hobby нь сард $5 (хэрэглээ дотор нь багтана). Хэрэглээ нь RAM, CPU-ээр секунд тутам тооцогдоно. Загвар ачаалсан backend ~3 GB RAM эзэлдэг тул сард ~$30 орчим болж болзошгүй (Railway-ийн хоёр хуудас өөр үнэ харуулдаг тул railway.com/pricing дээр шалгана уу). **Demo дууссаны дараа service-ийг зогсоовол зардал зогсоно.**
- **Хурд:** Серверийн CPU таны laptop-оос удаан байж болно. Шинжилгээ ойролцоогоор аудионы уртаар үргэлжилнэ, нэг хариулт 30–60 сек байж болно. Эхлээд туршаарай.
- **Нууц:** `.env`, JWT_SECRET, Gemini түлхүүр, Neon холбоосыг git, чатад бүү оруул.

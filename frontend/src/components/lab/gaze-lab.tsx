'use client'
// Харцын дүрмийн босгыг тааруулах өгөгдөл цуглуулах хэрэгсэл (багийн дотоод). Заавар: docs/gaze_protocol.md
// Видео, зураг хадгалахгүй, серверт юу ч илгээхгүй. Зөвхөн кадр бүрийн тоонууд энэ компьютерт CSV болж татагдана.
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { FaceLandmarker } from '@mediapipe/tasks-vision'
import { ArrowUp, Download, Play, RotateCcw, Square } from 'lucide-react'
import { useMediaStream } from '@/hooks/useMediaStream'
import {
  BLINK_KEYS,
  GAZE_KEYS,
  THRESHOLDS,
  classify,
  createFaceLandmarker,
  detect,
  type FaceFeatures,
  type FrameObservation,
} from '@/lib/bodyLanguage'

const INTERVAL_MS = 100 // секундэд ~10 кадр
const SETTLE_MS = 2500 // зааврыг уншиж, харцаа шилжүүлэх хугацаа. Энэ хооронд бичихгүй.
const RECORD_MS = 6000
const ROUNDS = 2

type Target = { id: string; text: string; mark?: 'camera' | 'dot'; ms?: number }

// "camera", "camera_talk" нь камер руу харсан (эерэг), бусад нь харцаа буруулсан (сөрөг) жишээ.
// scripts/tune_gaze.py-ийн --positive анхдагч утгатай ижил.
const POSITIVE = new Set(['camera', 'camera_talk'])
const TARGETS: Target[] = [
  { id: 'camera', text: 'Камерын линз рүү шууд хар', mark: 'camera' },
  {
    id: 'camera_talk',
    text: 'Камер руу хараад өөрийгөө 1–2 өгүүлбэрээр танилцуул',
    mark: 'camera',
    ms: 8000,
  },
  { id: 'screen', text: 'Дэлгэцийн голд байгаа цэг рүү хар', mark: 'dot' },
  { id: 'down', text: 'Ширээ, гар руугаа доош хар (тэмдэглэл уншиж байгаа мэт)' },
  { id: 'left', text: 'Дэлгэцнээс гадна, зүүн тийш хар' },
  { id: 'right', text: 'Дэлгэцнээс гадна, баруун тийш хар' },
  { id: 'up', text: 'Тааз руу дээш хар (бодож байгаа мэт)' },
  { id: 'eyes_down', text: 'Толгойгоо хөдөлгөлгүй, зөвхөн нүдээрээ доош хар' },
  { id: 'eyes_side', text: 'Толгойгоо хөдөлгөлгүй, зөвхөн нүдээрээ хажуу тийш хар' },
]
const TOTAL_MIN = Math.ceil(
  (ROUNDS * TARGETS.reduce((s, t) => s + SETTLE_MS + (t.ms ?? RECORD_MS), 0)) / 60000,
)
const CAMERA_POS = {
  laptop: 'Зөөврийн компьютерийн камер',
  external: 'Гадны дэлгэцийн дээрх камер',
  other: 'Бусад',
} as const
type CameraPos = keyof typeof CAMERA_POS

type Segment = { round: number; index: number; target: Target; settleEnd: number; end: number }
type Row = {
  round: number
  segment: number
  target: string
  t_ms: number
  f: FaceFeatures | null
  obs: FrameObservation
}
type Run = { t0: number; schedule: Segment[]; rows: Row[]; segIndex: number }
type View = { seg: Segment; recording: boolean; progress: number; total: number }

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Тойрог бүрт бүх заавар санамсаргүй дарааллаар. Цаг нь эхэлснээс хойших мс. */
function buildSchedule(): Segment[] {
  const out: Segment[] = []
  let t = 0
  for (let round = 1; round <= ROUNDS; round++) {
    for (const target of shuffle(TARGETS)) {
      const settleEnd = t + SETTLE_MS
      const end = settleEnd + (target.ms ?? RECORD_MS)
      out.push({ round, index: out.length + 1, target, settleEnd, end })
      t = end
    }
  }
  return out
}

/** Харцаа буруулсан хүн дэлгэц харахгүй тул шинэ заавар бүрийг дуут дохиогоор мэдэгдэнэ. */
function beep(ctx: AudioContext | null) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = 880
  gain.gain.value = 0.15
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + 0.15)
}

function leaveRun(audio: RefObject<AudioContext | null>) {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  void audio.current?.close()
  audio.current = null
}

const isContact = (o: FrameObservation) => o.face && !o.blink && o.eyeContact

function toCsv(rows: Row[], meta: { code: string; glasses: boolean; cameraPos: CameraPos }) {
  const fmt = (x: number | undefined, digits: number) => (x === undefined ? '' : x.toFixed(digits))
  const header = [
    'participant',
    'glasses',
    'camera_pos',
    'round',
    'segment',
    'target',
    't_ms',
    'face',
    'yaw',
    'pitch',
    'gaze',
    'blink',
    ...GAZE_KEYS,
    ...BLINK_KEYS,
    'rule',
  ]
  const lines = rows.map((r) => {
    const rule = r.obs.face ? (r.obs.blink ? '' : r.obs.eyeContact ? '1' : '0') : '0'
    return [
      meta.code,
      meta.glasses ? '1' : '0',
      meta.cameraPos,
      r.round,
      r.segment,
      r.target,
      r.t_ms,
      r.f ? '1' : '0',
      fmt(r.f?.yaw, 2),
      fmt(r.f?.pitch, 2),
      fmt(r.f?.gaze, 4),
      fmt(r.f?.blink, 4),
      ...GAZE_KEYS.map((k) => fmt(r.f?.blend[k], 4)),
      ...BLINK_KEYS.map((k) => fmt(r.f?.blend[k], 4)),
      rule,
    ].join(',')
  })
  return [header.join(','), ...lines].join('\n') + '\n'
}

function download(name: string, text: string) {
  // BOM: Excel-д кирилл зөв харагдана. Python талд utf-8-sig-ээр уншина.
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Заавар бүрийн кадр, нүүр олдсон %, одоогийн дүрмээр "камер руу харсан" %. */
function summarizeTargets(rows: Row[]) {
  return TARGETS.map((t) => {
    const rs = rows.filter((r) => r.target === t.id)
    const faces = rs.filter((r) => r.obs.face).length
    const judged = rs.filter((r) => !(r.obs.face && r.obs.blink)).length
    const contact = rs.filter((r) => isContact(r.obs)).length
    return {
      target: t,
      frames: rs.length,
      facePct: rs.length ? Math.round((100 * faces) / rs.length) : 0,
      contactPct: judged ? Math.round((100 * contact) / judged) : 0,
    }
  })
}

const num = (x: number | undefined, digits = 1) => (x === undefined ? '—' : x.toFixed(digits))

export function GazeLab() {
  const media = useMediaStream()
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const runRef = useRef<Run | null>(null)
  const [landmarker, setLandmarker] = useState<FaceLandmarker | null>(null)
  const [lmError, setLmError] = useState(false)
  const [live, setLive] = useState<{ f: FaceFeatures | null; obs: FrameObservation } | null>(null)
  const [mode, setMode] = useState<'setup' | 'running' | 'done'>('setup')
  const [view, setView] = useState<View | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [code, setCode] = useState('')
  const [glasses, setGlasses] = useState(false)
  const [cameraPos, setCameraPos] = useState<CameraPos>('laptop')

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = media.stream
  }, [media.stream])

  useEffect(() => {
    let alive = true
    let lm: FaceLandmarker | null = null
    createFaceLandmarker().then(
      (x) => {
        if (!alive) return x.close()
        lm = x
        setLandmarker(x)
      },
      (e) => {
        console.warn('MediaPipe ачаалж чадсангүй:', e)
        if (alive) setLmError(true)
      },
    )
    return () => {
      alive = false
      lm?.close()
    }
  }, [])

  useEffect(() => () => leaveRun(audioRef), [])

  // Нэг давталт: хуваарийн дагуу заавар солих, кадр шинжлэх, бичих.
  useEffect(() => {
    if (!landmarker) return
    let raf = 0
    let last = 0
    const tick = () => {
      const now = performance.now()
      const run = runRef.current
      let current: { seg: Segment; recording: boolean } | null = null
      if (run) {
        const t = now - run.t0
        const i = run.schedule.findIndex((s) => t < s.end)
        if (i < 0) {
          runRef.current = null
          leaveRun(audioRef)
          setRows(run.rows)
          setView(null)
          setMode('done')
        } else {
          const seg = run.schedule[i]
          current = { seg, recording: t >= seg.settleEnd }
          if (i !== run.segIndex) {
            run.segIndex = i
            beep(audioRef.current)
          }
        }
      }
      const video = videoRef.current
      if (video && video.readyState >= 2 && now - last >= INTERVAL_MS) {
        last = now
        try {
          const f = detect(landmarker, video, now)
          const obs = classify(f)
          setLive({ f, obs })
          if (run && current) {
            const { seg, recording } = current
            const t = now - run.t0
            const progress = recording
              ? (t - seg.settleEnd) / (seg.end - seg.settleEnd)
              : (t - seg.settleEnd + SETTLE_MS) / SETTLE_MS
            setView({ seg, recording, progress, total: run.schedule.length })
            if (recording) {
              run.rows.push({
                round: seg.round,
                segment: seg.index,
                target: seg.target.id,
                t_ms: Math.round(t - seg.settleEnd),
                f,
                obs,
              })
            }
          }
        } catch (e) {
          console.warn('MediaPipe кадр алдаа:', e)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [landmarker])

  const codeOk = /^P\d{2,3}$/.test(code)
  const ready = !!landmarker && !!media.stream && media.camera

  function start() {
    audioRef.current = new AudioContext() // товч дарсан үед л үүсгэнэ (browser-ийн autoplay дүрэм)
    document.documentElement.requestFullscreen?.()?.catch(() => {})
    runRef.current = { t0: performance.now(), schedule: buildSchedule(), rows: [], segIndex: -1 }
    setRows([])
    setMode('running')
  }

  function abort() {
    runRef.current = null
    leaveRun(audioRef)
    setView(null)
    setMode('setup')
  }

  function save() {
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
    download(`gaze_${code}_${stamp}.csv`, toCsv(rows, { code, glasses, cameraPos }))
  }

  const summary = mode === 'done' ? summarizeTargets(rows) : []

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-bold">Харцын дүрэм тааруулах хэрэгсэл</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
        Багийн дотоод хэрэгсэл. Видео, зураг хадгалагдахгүй, серверт юу ч илгээгдэхгүй. Зөвхөн
        толгойн өнцөг, нүдний харцын тоонууд энэ компьютерт CSV файл болж татагдана. Дэлгэрэнгүй:{' '}
        <code>docs/gaze_protocol.md</code>
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card flex flex-col gap-4 p-6">
          {mode === 'done' ? (
            <>
              <h2 className="text-lg font-bold">Дууслаа: {rows.length} кадр</h2>
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="py-1 font-medium">Заавар</th>
                    <th className="py-1 font-medium">Кадр</th>
                    <th className="py-1 font-medium">Нүүр олдсон</th>
                    <th className="py-1 font-medium">&quot;Камер руу харсан&quot;</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map((s) => (
                    <tr key={s.target.id} className="border-t border-border">
                      <td className="py-1.5">
                        {s.target.id}
                        {POSITIVE.has(s.target.id) && (
                          <span className="ml-1 text-xs text-primary">(камер)</span>
                        )}
                      </td>
                      <td className="py-1.5">{s.frames}</td>
                      <td className={`py-1.5 ${s.facePct < 80 ? 'text-destructive' : ''}`}>
                        {s.facePct}%
                      </td>
                      <td className="py-1.5 font-semibold">{s.contactPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs leading-5 text-muted-foreground">
                Одоогийн босгоор тооцов. &quot;(камер)&quot; мөрүүд 100%-д, бусад нь 0%-д ойр байвал
                дүрэм сайн ажиллаж байна. Олон хүний CSV-г <code>scripts/tune_gaze.py</code>-д өгч
                босгыг тааруулна.
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" onClick={save}>
                  <Download size={16} /> CSV татах
                </button>
                <button className="btn btn-outline" onClick={() => setMode('setup')}>
                  <RotateCcw size={16} /> Дахин эхлэх
                </button>
              </div>
            </>
          ) : (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm leading-6">
                <li>Оролцогчийн код оруул (P01 гэх мэт). Нэр бичихгүй.</li>
                <li>Баруун талд нүүр олдож, тоонууд өөрчлөгдөж байгааг шалга.</li>
                <li>
                  Эхлүүлэхэд дэлгэц бүтэн болно. Дуут дохио гарах бүрт дэлгэц рүү харж, зааврыг
                  уншаад заасан газар руугаа хар. Нийт ~{TOTAL_MIN} минут.
                </li>
              </ol>
              <label className="field-label">
                Оролцогчийн код
                <input
                  className="field"
                  value={code}
                  placeholder="P01"
                  onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
                />
              </label>
              <label className="field-label">
                Камерын байрлал
                <select
                  className="field"
                  value={cameraPos}
                  onChange={(e) => setCameraPos(e.target.value as CameraPos)}
                >
                  {Object.entries(CAMERA_POS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={glasses}
                  onChange={(e) => setGlasses(e.target.checked)}
                />
                Нүдний шил зүүсэн
              </label>
              {media.error && (
                <p className="text-sm text-destructive">
                  Камер олдсонгүй эсвэл зөвшөөрөл өгөөгүй байна.
                </p>
              )}
              {lmError && (
                <p className="text-sm text-destructive">
                  MediaPipe ачаалж чадсангүй. Интернэт холболтоо шалгаад хуудсаа дахин ачаална уу.
                </p>
              )}
              <button className="btn btn-primary" disabled={!ready || !codeOk} onClick={start}>
                <Play size={16} />
                {!landmarker && !lmError ? 'MediaPipe ачаалж байна…' : 'Эхлүүлэх'}
              </button>
            </>
          )}
        </section>

        <section className="card flex flex-col gap-3 p-6">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="aspect-video w-full scale-x-[-1] rounded-xl bg-black object-cover"
          />
          <LiveReadout live={live} />
        </section>
      </div>

      {mode === 'running' && (
        <RunOverlay view={view} onAbort={abort} />
      )}
    </main>
  )
}

function LiveReadout({ live }: { live: { f: FaceFeatures | null; obs: FrameObservation } | null }) {
  const obs = live?.obs
  const verdict = !obs
    ? ['…', 'bg-secondary']
    : !obs.face
      ? ['Нүүр олдсонгүй', 'bg-secondary']
      : obs.blink
        ? ['Нүд аньсан (тооцохгүй)', 'bg-secondary']
        : obs.eyeContact
          ? ['Камер руу харж байна', 'bg-green-600 text-white']
          : ['Камер руу харахгүй байна', 'bg-destructive text-white']
  const blinkTh = Number.isFinite(THRESHOLDS.blink) ? THRESHOLDS.blink : 'шүүхгүй'
  return (
    <div className="flex flex-col gap-3 text-sm">
      <span className={`self-start rounded-full px-3 py-1 text-xs font-semibold ${verdict[1]}`}>
        {verdict[0]}
      </span>
      <dl className="grid grid-cols-4 gap-2 text-center">
        {(
          [
            ['yaw', `${num(live?.f?.yaw)}°`],
            ['pitch', `${num(live?.f?.pitch)}°`],
            ['харц', num(live?.f?.gaze, 2)],
            ['нүд аньсан', num(live?.f?.blink, 2)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-xl bg-secondary p-2">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-mono font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs leading-5 text-muted-foreground">
        Одоогийн дүрэм: |yaw| ≤ {THRESHOLDS.yaw}°, |pitch| ≤ {THRESHOLDS.pitch}°, харц ≤{' '}
        {THRESHOLDS.gaze}, нүд аньсныг шүүх босго: {blinkTh}.
      </p>
    </div>
  )
}

function RunOverlay({ view, onAbort }: { view: View | null; onAbort: () => void }) {
  const target = view?.seg.target
  return (
    <div className="fixed inset-0 z-50 bg-background">
      {target?.mark === 'camera' && (
        <div className="absolute left-1/2 top-3 flex -translate-x-1/2 flex-col items-center text-primary">
          <ArrowUp size={56} />
          <span className="text-sm font-semibold">Камер</span>
        </div>
      )}
      {target?.mark === 'dot' && (
        <div className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
      )}
      <div className="absolute inset-x-6 top-1/2 mt-12 text-center">
        {view ? (
          <>
            <p className="text-sm font-semibold text-muted-foreground">
              {view.recording ? 'Бичиж байна' : 'Бэлдээрэй'}
            </p>
            <p className="mx-auto mt-2 max-w-2xl text-3xl font-bold leading-tight">{target?.text}</p>
          </>
        ) : (
          <p className="text-xl">Эхэлж байна…</p>
        )}
      </div>
      <div className="absolute inset-x-6 bottom-6 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="shrink-0">
          {view ? `${view.seg.index} / ${view.total} · ${view.seg.round}-р тойрог` : ''}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
          <div
            className={`h-full ${view?.recording ? 'bg-primary' : 'bg-muted-foreground/40'}`}
            style={{ width: `${Math.min(100, Math.max(0, (view?.progress ?? 0) * 100))}%` }}
          />
        </div>
        <button className="btn btn-outline min-h-9 shrink-0" onClick={onAbort}>
          <Square size={14} /> Зогсоох
        </button>
      </div>
    </div>
  )
}

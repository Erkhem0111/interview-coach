'use client'
import { Mic, MicOff, Video, VideoOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { UserVideo } from './video-tile'
export function Prejoin({
  stream,
  camera,
  mic,
  level,
  error,
  toggleCamera,
  toggleMic,
  selectCamera,
  selectMic,
  join,
  devices,
}: {
  stream: MediaStream | null
  camera: boolean
  mic: boolean
  level: number
  error: boolean
  toggleCamera: () => void
  toggleMic: () => void
  selectCamera: (id: string) => void
  selectMic: (id: string) => void
  join: () => void
  devices: MediaDeviceInfo[]
}) {
  const t = useTranslations('interview')
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-8 px-4 py-10 text-white">
      <div className="text-center">
        <p className="text-sm font-semibold text-[#aaa3ff]">MockMate · {t('mock')}</p>
        <h1 className="mt-3 text-3xl font-bold">{t('preTitle')}</h1>
        <p className="mt-2 text-sm text-white/60">{t('preText')}</p>
      </div>
      <div className="grid w-full items-center gap-8 md:grid-cols-2">
        <div>
          <UserVideo stream={stream} camera={camera} mic={mic} level={level} />
          <div className="mt-4 flex justify-center gap-3">
            <button
              onClick={toggleMic}
              aria-label={t('mic')}
              aria-pressed={mic}
              className="flex size-12 items-center justify-center rounded-full bg-white/10"
            >
              {mic ? <Mic size={20} /> : <MicOff size={20} />}
            </button>
            <button
              onClick={toggleCamera}
              aria-label={t('camera')}
              aria-pressed={camera}
              className="flex size-12 items-center justify-center rounded-full bg-white/10"
            >
              {camera ? <Video size={20} /> : <VideoOff size={20} />}
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">{t('device')}</h2>
          {error && (
            <p role="alert" className="rounded-xl bg-white/10 p-4 text-sm leading-6 text-white/70">
              {t('permission')}
            </p>
          )}
          <label className="text-sm">
            {t('camera')}
            <select
              onChange={(event) => selectCamera(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl bg-white/10 px-3 text-sm text-white"
            >
              {devices
                .filter((d) => d.kind === 'videoinput')
                .map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              {!devices.length && <option>{t('cameraOff')}</option>}
            </select>
          </label>
          <label className="text-sm">
            {t('mic')}
            <select
              onChange={(event) => selectMic(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl bg-white/10 px-3 text-sm text-white"
            >
              {devices
                .filter((d) => d.kind === 'audioinput')
                .map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              {!devices.length && <option>{t('mic')}</option>}
            </select>
          </label>
          <button onClick={join} className="btn btn-primary mt-3 w-full">
            {t('join')}
          </button>
        </div>
      </div>
    </div>
  )
}

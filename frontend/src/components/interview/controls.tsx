'use client'
import {
  Captions,
  Check,
  Play,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  SkipForward,
  Video,
  VideoOff,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
export function Controls({
  camera,
  mic,
  captions,
  canFinish,
  thinking,
  toggleCamera,
  toggleMic,
  toggleCaptions,
  finish,
  skip,
  end,
  transcript,
}: {
  camera: boolean
  mic: boolean
  captions: boolean
  canFinish: boolean
  thinking: boolean
  toggleCamera: () => void
  toggleMic: () => void
  toggleCaptions: () => void
  finish: () => void
  skip: () => void
  end: () => void
  transcript: () => void
}) {
  const t = useTranslations('interview')
  const buttons = [
    { name: t('mic'), icon: mic ? Mic : MicOff, click: toggleMic, active: mic },
    { name: t('camera'), icon: camera ? Video : VideoOff, click: toggleCamera, active: camera },
    { name: t('captions'), icon: Captions, click: toggleCaptions, active: captions },
    { name: t('skip'), icon: SkipForward, click: skip, active: true },
    { name: t('transcript'), icon: MessageSquareText, click: transcript, active: true },
  ]
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#292a35] p-2 text-white shadow-xl">
      <button
        onClick={finish}
        disabled={!canFinish}
        className="flex min-h-11 items-center gap-2 rounded-xl bg-[#6258d8] px-4 text-sm font-semibold hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {thinking ? <Play size={18} /> : <Check size={18} />}
        {thinking ? t('startAnswer') : t('finishAnswer')}
      </button>
      {buttons.map(({ name, icon: Icon, click, active }) => (
        <button
          key={name}
          onClick={click}
          aria-label={name}
          aria-pressed={active}
          title={name}
          className={`flex size-11 items-center justify-center rounded-xl ${active ? 'bg-white/10 hover:bg-white/20' : 'bg-[#d84f58] hover:opacity-90'}`}
        >
          <Icon size={19} />
        </button>
      ))}
      <button
        onClick={end}
        className="flex min-h-11 items-center gap-2 rounded-xl bg-[#d84f58] px-4 text-sm font-semibold hover:opacity-90"
      >
        <PhoneOff size={18} />
        <span className="hidden sm:inline">{t('end')}</span>
      </button>
    </div>
  )
}

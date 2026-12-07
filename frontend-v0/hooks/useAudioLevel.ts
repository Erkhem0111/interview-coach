'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
export function useAudioLevel(stream: MediaStream | null) {
  const [level, setLevel] = useState(0)
  const context = useRef<AudioContext | null>(null)
  const frame = useRef(0)
  const initialize = useCallback(async () => {
    if (!stream?.getAudioTracks().length) return
    const ctx = new AudioContext()
    context.current = ctx
    await ctx.resume()
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    const values = new Uint8Array(analyser.frequencyBinCount)
    const tick = () => {
      analyser.getByteFrequencyData(values)
      setLevel(values.reduce((a, b) => a + b, 0) / values.length / 255)
      frame.current = requestAnimationFrame(tick)
    }
    tick()
  }, [stream])
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      void context.current?.close()
    },
    [],
  )
  return { level, initialize }
}

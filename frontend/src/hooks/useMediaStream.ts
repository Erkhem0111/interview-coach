'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

export function useMediaStream(defaultCamera = '', defaultMic = '') {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState(false)
  const [camera, setCamera] = useState(true)
  const [mic, setMic] = useState(true)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [videoId, setVideoId] = useState(defaultCamera)
  const [audioId, setAudioId] = useState(defaultMic)
  const current = useRef<MediaStream | null>(null)
  const mounted = useRef(false)
  const start = useCallback(async (video = '', audio = '') => {
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: video ? { deviceId: { exact: video } } : true,
        audio: audio ? { deviceId: { exact: audio } } : true,
      })
      if (!mounted.current) {
        next.getTracks().forEach((track) => track.stop())
        return
      }
      current.current?.getTracks().forEach((track) => track.stop())
      current.current = next
      setStream(next)
      setCamera(true)
      setMic(true)
      setError(false)
      setDevices(await navigator.mediaDevices.enumerateDevices())
    } catch {
      if (mounted.current) {
        setError(true)
        setCamera(false)
        setMic(false)
      }
    }
  }, [])
  const toggleCamera = useCallback(() => {
    setCamera((value) => {
      current.current?.getVideoTracks().forEach((track) => {
        track.enabled = !value
      })
      return current.current?.getVideoTracks().length ? !value : false
    })
  }, [])
  const toggleMic = useCallback(() => {
    setMic((value) => {
      current.current?.getAudioTracks().forEach((track) => {
        track.enabled = !value
      })
      return current.current?.getAudioTracks().length ? !value : false
    })
  }, [])
  const selectCamera = useCallback(
    (id: string) => {
      setVideoId(id)
      void start(id, audioId)
    },
    [audioId, start],
  )
  const selectMic = useCallback(
    (id: string) => {
      setAudioId(id)
      void start(videoId, id)
    },
    [videoId, start],
  )
  useEffect(() => {
    mounted.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- камер/микрофоны зөвшөөрлийг эхлэхэд нэг удаа асууна
    void start(defaultCamera, defaultMic)
    return () => {
      mounted.current = false
      current.current?.getTracks().forEach((track) => track.stop())
    }
  }, [start, defaultCamera, defaultMic])
  return { stream, error, camera, mic, devices, toggleCamera, toggleMic, selectCamera, selectMic }
}

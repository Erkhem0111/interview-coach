"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";

import { createFaceLandmarker, observe, summarize, type BodyLanguage, type FrameObservation } from "@/lib/bodyLanguage";

const INTERVAL_MS = 200; // секундэд ~5 кадр шинжилнэ

/** Бичлэг хийж байх хугацаанд камерын кадрыг шинжилж, дуусахад нэгтгэсэн үр дүнг буцаана. */
export function useBodyLanguage(videoRef: RefObject<HTMLVideoElement | null>) {
  const [status, setStatus] = useState<"off" | "loading" | "ready" | "error">("off");
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const obsRef = useRef<FrameObservation[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      landmarkerRef.current?.close();
    };
  }, []);

  async function init() {
    if (landmarkerRef.current) return;
    setStatus("loading");
    try {
      landmarkerRef.current = await createFaceLandmarker();
      setStatus("ready");
    } catch (e) {
      console.warn("MediaPipe ачаалж чадсангүй:", e);
      setStatus("error");
    }
  }

  function loop() {
    const video = videoRef.current;
    const lm = landmarkerRef.current;
    const now = performance.now();
    if (video && lm && video.readyState >= 2 && now - lastRef.current >= INTERVAL_MS) {
      lastRef.current = now;
      try {
        obsRef.current.push(observe(lm, video, now));
      } catch (e) {
        console.warn("MediaPipe кадр алдаа:", e);
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }

  function start() {
    obsRef.current = [];
    lastRef.current = 0;
    if (landmarkerRef.current) rafRef.current = requestAnimationFrame(loop);
  }

  function stop(): BodyLanguage | null {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    return landmarkerRef.current ? summarize(obsRef.current) : null;
  }

  return { status, init, start, stop };
}

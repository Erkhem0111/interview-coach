"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";

import { createFaceLandmarker, observe, summarize, type BodyLanguage, type FrameObservation } from "@/lib/bodyLanguage";

const INTERVAL_MS = 200; // секундэд ~5 кадр шинжилнэ

/** Бичлэг хийж байх хугацаанд камерын кадрыг шинжилж, дуусахад нэгтгэсэн үр дүнг буцаана. */
export function useBodyLanguage(videoRef: RefObject<HTMLVideoElement | null>) {
  const [status, setStatus] = useState<"off" | "loading" | "ready" | "error">("off");
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const loadingRef = useRef<Promise<void> | null>(null);
  const aliveRef = useRef(true);
  const obsRef = useRef<FrameObservation[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      loadingRef.current = null;
    };
  }, []);

  /** Загварыг нэг л удаа ачаална. Ачаалж байх үед дахин дуудвал ижил Promise буцаана. */
  const init = useCallback((): Promise<void> => {
    if (landmarkerRef.current) return Promise.resolve();
    if (loadingRef.current) return loadingRef.current;
    setStatus("loading");
    const p: Promise<void> = createFaceLandmarker().then(
      (lm) => {
        if (!aliveRef.current || loadingRef.current !== p) {
          lm.close(); // хуудсыг орхисон эсвэл шинэ ачаалалт эхэлсэн
          return;
        }
        landmarkerRef.current = lm;
        setStatus("ready");
      },
      (e) => {
        if (loadingRef.current !== p) return;
        console.warn("MediaPipe ачаалж чадсангүй:", e);
        loadingRef.current = null; // дараагийн init() дахин оролдоно
        setStatus("error");
      },
    );
    loadingRef.current = p;
    return p;
  }, []);

  function loop() {
    const video = videoRef.current; // камер унтраалттай үед <video> байхгүй тул кадр тоологдохгүй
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

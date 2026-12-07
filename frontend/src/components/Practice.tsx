"use client";

import { useEffect, useRef, useState } from "react";

import ResultCard from "@/components/ResultCard";
import { getQuestions, speak, submitAnswer, type AnswerResult, type Question } from "@/lib/api";
import { useBodyLanguage } from "@/lib/useBodyLanguage";

type Phase = "idle" | "ready" | "recording" | "processing" | "result";

// Зөвхөн аудио бичнэ. Видео серверт явахгүй.
function pickMime(): { mime: string; ext: string } {
  const options = [
    { mime: "audio/webm;codecs=opus", ext: "webm" },
    { mime: "audio/webm", ext: "webm" },
    { mime: "audio/mp4", ext: "mp4" }, // Safari
  ];
  return options.find((o) => MediaRecorder.isTypeSupported(o.mime)) ?? { mime: "", ext: "webm" };
}

export default function Practice() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const body = useBodyLanguage(videoRef);

  const question = questions[index];

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function ask(q: Question) {
    try {
      const url = await speak(q.text);
      await new Audio(url).play();
    } catch (e) {
      // TTS ажиллахгүй байсан ч асуултыг дэлгэцэн дээр уншиж болно
      console.warn("TTS алдаа:", e);
    }
  }

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      void body.init(); // MediaPipe-ийг ард нь ачаална. Бүтэлгүйтвэл биеийн хэлэмжгүйгээр үргэлжилнэ.
      const qs = await getQuestions(5);
      setQuestions(qs);
      setIndex(0);
      setPhase("ready");
      await ask(qs[0]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function record() {
    const stream = streamRef.current;
    if (!stream) return;
    const { mime, ext } = pickMime();
    const audioOnly = new MediaStream(stream.getAudioTracks());
    const rec = new MediaRecorder(audioOnly, mime ? { mimeType: mime } : undefined);
    chunksRef.current = [];
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.onstop = async () => {
      if (timerRef.current) clearInterval(timerRef.current);
      const bodyLanguage = body.stop();
      setPhase("processing");
      try {
        const blob = new Blob(chunksRef.current, { type: mime || "audio/webm" });
        setResult(await submitAnswer(question.text, blob, ext, bodyLanguage));
        setPhase("result");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setPhase("ready");
      }
    };
    recorderRef.current = rec;
    rec.start();
    body.start();
    setSeconds(0);
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    setPhase("recording");
  }

  function stop() {
    recorderRef.current?.stop();
  }

  async function next() {
    const i = index + 1;
    setResult(null);
    if (i >= questions.length) {
      setPhase("idle");
      streamRef.current?.getTracks().forEach((t) => t.stop());
      return;
    }
    setIndex(i);
    setPhase("ready");
    await ask(questions[i]);
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Ярилцлагын AI дасгалжуулагч</h1>
        <p className="text-neutral-600">Асуултыг сонсоод камерын өмнө хариулна уу. Хариулт бүрийн дараа зөвлөгөө авна.</p>
      </header>

      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={`aspect-video w-full rounded-xl bg-black object-cover ${phase === "idle" ? "hidden" : ""}`}
      />

      {question && phase !== "idle" && (
        <div className="rounded-xl border border-neutral-200 p-4">
          <div className="text-xs text-neutral-500">
            Асуулт {index + 1}/{questions.length} · {question.category}
          </div>
          <div className="mt-1 text-lg font-medium">{question.text}</div>
          <button onClick={() => ask(question)} className="mt-2 text-sm text-blue-700 underline">
            Дахин сонсох
          </button>
        </div>
      )}

      {phase !== "idle" && body.status !== "ready" && (
        <p className="text-xs text-neutral-500">
          {body.status === "loading" && "Биеийн хэлэмжийн загвар ачаалж байна…"}
          {body.status === "error" && "Биеийн хэлэмжийн загвар ачаалагдсангүй. Яриа, агуулгын үнэлгээ ажиллана."}
        </p>
      )}

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex gap-3">
        {phase === "idle" && (
          <button onClick={start} className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white">
            Дадлага эхлэх
          </button>
        )}
        {phase === "ready" && (
          <button onClick={record} className="rounded-lg bg-red-600 px-5 py-2.5 font-medium text-white">
            ● Хариулж эхлэх
          </button>
        )}
        {phase === "recording" && (
          <button onClick={stop} className="rounded-lg bg-neutral-800 px-5 py-2.5 font-medium text-white">
            ■ Дуусгах ({seconds} сек)
          </button>
        )}
        {phase === "processing" && <p className="text-neutral-600">Хариултыг шинжилж байна…</p>}
        {phase === "result" && (
          <button onClick={next} className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white">
            {index + 1 < questions.length ? "Дараагийн асуулт" : "Дуусгах"}
          </button>
        )}
      </div>

      {result && <ResultCard result={result} />}
    </div>
  );
}

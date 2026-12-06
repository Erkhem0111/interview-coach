import type { AnswerResult, Evaluation } from "@/lib/api";

const CRITERIA: Record<keyof Evaluation["scores"], string> = {
  relevance: "Асуултад хамааралтай",
  structure: "STAR бүтэц",
  specificity: "Тодорхой жишээ",
  clarity: "Ойлгомжтой",
};

function Bar({ label, value, max = 5 }: { label: string; value: number; max?: number }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-40 shrink-0 text-neutral-600">{label}</span>
      <div className="h-2 flex-1 rounded bg-neutral-200">
        <div className="h-2 rounded bg-blue-600" style={{ width: `${(100 * value) / max}%` }} />
      </div>
      <span className="w-10 text-right font-medium">
        {value}/{max}
      </span>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="text-xl font-semibold">{value}</div>
      {hint && <div className="text-xs text-neutral-500">{hint}</div>}
    </div>
  );
}

export default function ResultCard({ result }: { result: AnswerResult }) {
  const ev = result.evaluation;
  const sp = result.speech;
  const bl = result.body_language;
  const fillers = Object.entries(sp.filler_words ?? {});

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-2 font-semibold">Таны хариулт (STT)</h3>
        <p className="rounded-lg bg-neutral-100 p-3 text-sm leading-relaxed">{result.stt.text || "—"}</p>
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Агуулгын үнэлгээ</h3>
        {!ev && <p className="text-sm text-neutral-500">Хариулт хоосон байна.</p>}
        {ev && "error" in ev && <p className="text-sm text-red-600">{ev.error}</p>}
        {ev && "scores" in ev && (
          <div className="space-y-3">
            <div className="text-3xl font-bold">
              {ev.overall}
              <span className="text-base font-normal text-neutral-500">/5</span>
            </div>
            {(Object.keys(CRITERIA) as (keyof Evaluation["scores"])[]).map((k) => (
              <Bar key={k} label={CRITERIA[k]} value={ev.scores[k]} />
            ))}
            <p className="text-sm">{ev.summary}</p>
            {ev.strengths.length > 0 && (
              <div className="text-sm">
                <div className="font-medium text-green-700">Сайн байсан</div>
                <ul className="list-disc pl-5">{ev.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            )}
            {ev.improvements.length > 0 && (
              <div className="text-sm">
                <div className="font-medium text-amber-700">Сайжруулах</div>
                <ul className="list-disc pl-5">{ev.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            )}
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Яриа ба биеийн хэлэмж</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Ярианы хурд" value={`${sp.words_per_minute ?? "—"}`} hint="үг/минут" />
          <Stat label="Гацалт (ааа, эээ)" value={`${sp.hesitations}`} />
          <Stat label="Урт завсарлага" value={`${sp.long_pauses ?? "—"}`} hint="2 секундээс урт" />
          <Stat label="Камер руу харсан" value={`${bl.eye_contact_pct}%`} />
          <Stat label="Инээмсэглэл" value={`${bl.smile_pct}%`} />
          <Stat label="Нүүр харагдсан" value={`${bl.face_visible_pct}%`} />
        </div>
        {fillers.length > 0 && (
          <p className="mt-2 text-sm text-neutral-600">
            Олон давтагдсан үг: {fillers.map(([w, n]) => `"${w}" ×${n}`).join(", ")}
          </p>
        )}
      </section>
    </div>
  );
}

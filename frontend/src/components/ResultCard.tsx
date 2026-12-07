import type { AnswerResult, StarKey } from "@/lib/api";

const STAR: { key: StarKey; label: string }[] = [
  { key: "situation", label: "S · Нөхцөл байдал" },
  { key: "task", label: "T · Даалгавар" },
  { key: "action", label: "A · Үйлдэл" },
  { key: "result", label: "R · Үр дүн" },
];

function Dots({ value, max = 2 }: { value: number; max?: number }) {
  return (
    <span className="inline-flex gap-1">
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`h-2.5 w-6 rounded ${i < value ? "bg-blue-600" : "bg-neutral-200"}`} />
      ))}
    </span>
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
        <h3 className="mb-2 font-semibold">Таны хариулт</h3>
        <p className="rounded-lg bg-neutral-100 p-3 text-sm leading-relaxed">{result.stt.text || "—"}</p>
      </section>

      <section>
        <h3 className="mb-2 font-semibold">STAR үнэлгээ</h3>
        {!ev && <p className="text-sm text-neutral-500">Хариулт хоосон байна.</p>}
        {ev && "error" in ev && <p className="text-sm text-red-600">{ev.error}</p>}
        {ev && "star" in ev && (
          <div className="space-y-3">
            <div className="text-3xl font-bold">
              {ev.total}
              <span className="text-base font-normal text-neutral-500">/{ev.max_total}</span>
            </div>
            {STAR.map(({ key, label }) => (
              <div key={key} className="text-sm">
                <div className="flex items-center gap-3">
                  <span className="w-40 shrink-0 font-medium">{label}</span>
                  <Dots value={ev.star[key].score} />
                </div>
                <p className="ml-40 pl-3 text-neutral-600">{ev.star[key].comment}</p>
              </div>
            ))}
            <div className="rounded-lg bg-amber-50 p-3 text-sm">
              <span className="font-medium text-amber-800">Сайжруулах: </span>
              {ev.improvement}
            </div>
            <p className="text-sm text-neutral-700">{ev.summary}</p>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Яриа</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Ярианы хурд" value={`${sp.words_per_minute}`} hint="үг/минут" />
          <Stat label="Завсарлага" value={`${sp.pauses}`} hint="1 секундээс урт" />
          <Stat label="Хамгийн урт завсар" value={`${sp.longest_pause_s} с`} />
        </div>
        {fillers.length > 0 && (
          <p className="mt-2 text-sm text-neutral-600">
            Олон давтагдсан үг: {fillers.map(([w, n]) => `"${w}" ×${n}`).join(", ")}
          </p>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Биеийн хэлэмж</h3>
        {bl ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Камер руу харсан" value={`${bl.eye_contact_pct}%`} />
            <Stat label="Нүүр харагдсан" value={`${bl.face_visible_pct}%`} />
            <Stat label="Инээмсэглэл" value={`${bl.smile_pct}%`} />
          </div>
        ) : (
          <p className="text-sm text-neutral-500">MediaPipe ачаалагдаагүй тул хэмжигдсэнгүй.</p>
        )}
        <p className="mt-2 text-xs text-neutral-500">Видео таны төхөөрөмжөөс гарахгүй. Зөвхөн эдгээр тоо серверт очно.</p>
      </section>
    </div>
  );
}

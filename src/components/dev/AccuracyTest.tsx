"use client";

import { useEffect, useRef, useState } from "react";
import { LINE_COLORS } from "@/components/palm/PalmLineReveal";
import type { Point } from "@/lib/hand-detector";
import { preparePhoto } from "@/lib/image-quality";
import { PASS_F1, scoreLine, TOLERANCE, wilson, type LineScore } from "@/lib/line-score";
import { linePath, type LineConfidence, type PalmLineKey, type PalmLines } from "@/lib/palm-lines";
import { findHand, traceWholePhoto, traceWithHand } from "@/lib/palm-trace";

/**
 * Accuracy test (English only, development only).
 * 1. Add palm photos. 2. Mark the real lines by hand. 3. Run the tracer and score it.
 * Photos stay in this tab; the marks are kept in localStorage and can be saved as a file.
 */

const KEYS: PalmLineKey[] = ["heart", "head", "life", "fate"];
const METHODS = {
  template: "No AI (standard template)",
  whole: "AI, whole photo (earlier method)",
  crop: "AI, palm close-up (current method)",
} as const;
type Method = keyof typeof METHODS;

/** Points marked on one photo (0..1). An empty array means "not visible"; a missing key means not marked yet. */
type Marks = Partial<Record<PalmLineKey, Point[]>>;

interface Item {
  id: string;
  name: string;
  url: string;
  canvas: HTMLCanvasElement;
  hand: Point[] | null;
}
interface Run {
  lines: PalmLines;
  confidence?: Record<PalmLineKey, LineConfidence> | null;
}
type Runs = Record<string, Partial<Record<Method, Run | "failed">>>;
interface Row extends LineScore {
  photo: string;
  method: Method;
  line: PalmLineKey;
  confidence: string;
}

const STORE = "pv-accuracy-marks-v1";
const isMarked = (m?: Marks) => !!m && KEYS.every((k) => m[k] && m[k].length !== 1);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function save(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

async function load(file: File): Promise<Item | null> {
  const bytes = await file.arrayBuffer();
  // Identify the photo by its content, so marks survive a rename and never attach to another photo.
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const id = Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  const photo = await preparePhoto(file);
  if (!photo.dataUrl) return null;
  const img = new Image();
  img.src = photo.dataUrl;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = photo.width;
  canvas.height = photo.height;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  return { id, name: file.name, url: photo.dataUrl, canvas, hand: await findHand(canvas) };
}

function scoreAll(items: Item[], marks: Record<string, Marks>, runs: Runs): Row[] {
  const rows: Row[] = [];
  for (const item of items) {
    const m = marks[item.id];
    if (!isMarked(m) || !item.hand) continue;
    const { width: w, height: h } = item.canvas;
    const px = (p: Point) => ({ x: p.x * w, y: p.y * h });
    const a = px(item.hand[5]), b = px(item.hand[17]);
    const palmWidth = Math.hypot(a.x - b.x, a.y - b.y);
    for (const method of Object.keys(METHODS) as Method[]) {
      const run = runs[item.id]?.[method];
      if (!run || run === "failed") continue;
      for (const line of KEYS) {
        rows.push({
          photo: item.name,
          method,
          line,
          confidence: run.confidence?.[line] ?? "",
          ...scoreLine(m![line]!.map(px), run.lines[line].map(px), palmWidth),
        });
      }
    }
  }
  return rows;
}

function Result({ rows, method }: { rows: Row[]; method: Method }) {
  const mine = rows.filter((r) => r.method === method);
  if (!mine.length) return null;
  const line = (label: string, set: Row[]) => {
    if (!set.length) return null;
    const k = set.filter((r) => r.correct).length;
    const [lo, hi] = wilson(k, set.length);
    const d = set.flatMap((r) => (r.distance === null ? [] : [r.distance]));
    return (
      <tr key={label} className="border-t border-sky">
        <th scope="row" className="py-2 pr-4 text-left font-semibold">{label}</th>
        <td className="pr-4 tabular-nums">{k} of {set.length} ({pct(k / set.length)})</td>
        <td className="pr-4 tabular-nums">{pct(lo)}–{pct(hi)}</td>
        <td className="pr-4 tabular-nums">{d.length ? `${((d.reduce((x, y) => x + y, 0) / d.length) * 100).toFixed(1)}%` : "–"}</td>
        <td className="pr-4 tabular-nums">{set.filter((r) => r.expected && !r.drawn).length}</td>
        <td className="tabular-nums">{set.filter((r) => !r.expected && r.drawn).length}</td>
      </tr>
    );
  };
  return (
    <div className="mt-6 overflow-x-auto">
      <h3 className="text-xl text-navy">{METHODS[method]}</h3>
      <table className="mt-2 w-full text-[15px]">
        <thead>
          <tr className="text-left text-sm text-ink/70">
            <th className="pr-4">Line</th><th className="pr-4">Correct</th><th className="pr-4">Likely range</th>
            <th className="pr-4">Average distance</th><th className="pr-4">Missed</th><th>Invented</th>
          </tr>
        </thead>
        <tbody>
          {line("All lines", mine)}
          {KEYS.map((k) => line(k[0].toUpperCase() + k.slice(1), mine.filter((r) => r.line === k)))}
          {method === "crop" && line("Drawn as clear", mine.filter((r) => r.confidence === "clear"))}
          {method === "crop" && line("Drawn as uncertain", mine.filter((r) => r.confidence === "uncertain"))}
        </tbody>
      </table>
    </div>
  );
}

export function AccuracyTest() {
  const [items, setItems] = useState<Item[]>([]);
  const [marks, setMarks] = useState<Record<string, Marks>>({});
  const [runs, setRuns] = useState<Runs>({});
  const [at, setAt] = useState(0);
  const [line, setLine] = useState<PalmLineKey>("heart");
  const [busy, setBusy] = useState<string | null>(null);
  const [compare, setCompare] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const ready = useRef(false);

  useEffect(() => {
    try {
      setMarks(JSON.parse(localStorage.getItem(STORE) ?? "{}"));
    } catch {
      /* start fresh */
    }
    ready.current = true;
  }, []);
  useEffect(() => {
    if (ready.current && Object.keys(marks).length) localStorage.setItem(STORE, JSON.stringify(marks));
  }, [marks]);

  const item = items[at];
  const mine: Marks = (item && marks[item.id]) || {};
  const update = (points: Point[] | undefined) =>
    item && setMarks((all) => {
      const next = { ...all[item.id] };
      if (points) next[line] = points;
      else delete next[line];
      return { ...all, [item.id]: next };
    });

  const usable = items.filter((i) => i.hand && isMarked(marks[i.id]));
  const todo = (i: Item, m: Method) => !runs[i.id]?.[m] || runs[i.id]?.[m] === "failed";
  const aiMethods: Method[] = compare ? ["crop", "whole"] : ["crop"];
  const calls = usable.reduce((n, i) => n + aiMethods.filter((m) => todo(i, m)).length, 0);

  async function add(files: FileList) {
    const found: Item[] = [];
    let bad = 0;
    for (const [n, file] of [...files].entries()) {
      setBusy(`Loading photo ${n + 1} of ${files.length}…`);
      const next = await load(file).catch(() => null);
      if (!next) bad++;
      else if (![...items, ...found].some((i) => i.id === next.id)) found.push(next);
    }
    setItems((all) => [...all, ...found]);
    setNotice(bad ? `${bad} photo(s) couldn't be opened.` : null);
    setBusy(null);
  }

  async function run() {
    let failed = 0;
    for (const [n, i] of usable.entries()) {
      for (const method of ["template", ...aiMethods] as Method[]) {
        if (!todo(i, method)) continue;
        setBusy(`Photo ${n + 1} of ${usable.length}: ${METHODS[method]}…`);
        let out: Run | "failed" = "failed";
        try {
          if (method === "whole") {
            const lines = await traceWholePhoto(i.canvas, i.hand!);
            if (lines) out = { lines };
          } else {
            const r = await traceWithHand(i.canvas, i.hand!, method === "crop");
            // An AI method that fell back to the template must not be scored as the AI.
            if (r?.trace.lines && (method === "template" || r.usedAi)) out = { lines: r.trace.lines, confidence: r.trace.confidence };
          }
        } catch (err) {
          console.warn("[accuracy]", err);
        }
        if (out === "failed") failed++;
        setRuns((all) => ({ ...all, [i.id]: { ...all[i.id], [method]: out } }));
      }
    }
    setBusy(null);
    setNotice(
      failed
        ? `${failed} run(s) got no answer, so they are not scored. Check that MOCK_AI=0 and ANTHROPIC_API_KEY are set in .env.local, restart the server, then run again.`
        : null,
    );
  }

  async function importMarks(file: File) {
    try {
      const data = JSON.parse(await file.text()) as Record<string, Marks>;
      setMarks((all) => ({ ...all, ...data }));
    } catch {
      setNotice("That marks file couldn't be read.");
    }
  }

  const rows = scoreAll(items, marks, runs);
  const failures = Object.values(runs).flatMap((r) => Object.values(r)).filter((r) => r === "failed").length;
  function exportCsv() {
    const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["photo", "method", "line", "confidence", "expected", "drawn", "correct", "f1", "distance"] as const;
    save("palm-accuracy.csv", [head.join(","), ...rows.map((r) => head.map((h) => cell(r[h])).join(","))].join("\n"), "text/csv");
  }

  const w = item?.canvas.width ?? 1, h = item?.canvas.height ?? 1;
  const unit = Math.max(w, h) / 100;
  const run1 = item && isMarked(mine) ? runs[item.id]?.crop : undefined; // only shown after marking, so it can't sway the marks

  return (
    <section className="bg-mist py-10">
      <div className="container-page space-y-6">
        <header>
          <h1 className="text-4xl text-navy">Palm line accuracy test</h1>
          <p className="mt-2 max-w-2xl">Add palm photos, mark the real lines by hand, then see how closely the app matches them. Photos stay in this tab until you run the test, which sends them to the AI.</p>
        </header>

        <div className="card space-y-3">
          <h2 className="text-2xl text-navy">1. Add photos</h2>
          <input type="file" aria-label="Palm photos" accept="image/jpeg,image/png,image/webp" multiple disabled={!!busy}
            onChange={(e) => { const f = e.target.files; if (f?.length) void add(f).then(() => { e.target.value = ""; }); }} />
          <div className="flex flex-wrap gap-2">
            {items.map((i, n) => (
              <button key={i.id} type="button" onClick={() => { setAt(n); setLine("heart"); }} aria-pressed={n === at}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${n === at ? "bg-navy text-white" : "bg-sky text-navy"}`}>
                {n + 1}. {!i.hand ? "No hand found" : isMarked(marks[i.id]) ? "Marked" : "To mark"}
              </button>
            ))}
          </div>
        </div>

        {item && (
          <div className="card space-y-4">
            <h2 className="text-2xl text-navy">2. Mark the lines: {item.name}</h2>
            {!item.hand && <p className="field-error">The app found no hand on this photo, so it won&apos;t be scored.</p>}
            <p>Pick a line, then click along its whole crease from one end to the other.</p>
            <div className="flex flex-wrap gap-2">
              {KEYS.map((k) => (
                <button key={k} type="button" aria-pressed={line === k} onClick={() => setLine(k)}
                  className={`flex items-center gap-2 rounded-full border-2 px-4 py-1.5 font-semibold text-navy capitalize ${line === k ? "border-navy" : "border-sky"}`}>
                  <span className="h-3 w-3 rounded-full" style={{ background: LINE_COLORS[k] }} aria-hidden />
                  {k}{mine[k] ? (mine[k].length ? ` (${mine[k].length})` : " (not visible)") : ""}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-outline" onClick={() => update((mine[line]?.length ?? 0) > 1 ? mine[line]!.slice(0, -1) : undefined)}>Undo point</button>
              <button type="button" className="btn-outline" onClick={() => update(undefined)}>Clear line</button>
              <button type="button" className="btn-outline" onClick={() => update([])}>Line not visible</button>
            </div>
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-2xl cursor-crosshair rounded-2xl"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                update([...(mine[line] ?? []), { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }]);
              }}>
              <image href={item.url} width={w} height={h} />
              {KEYS.map((k) => (
                <g key={k}>
                  <path d={linePath(mine[k] ?? [], w, h)} fill="none" stroke={LINE_COLORS[k]} strokeWidth={unit * 0.4} />
                  {mine[k]?.map((p, i) => <circle key={i} cx={p.x * w} cy={p.y * h} r={unit * 0.5} fill={LINE_COLORS[k]} />)}
                  {run1 && run1 !== "failed" && (
                    <path d={linePath(run1.lines[k], w, h)} fill="none" stroke="#ffffff" strokeWidth={unit * 0.4} strokeDasharray={`${unit} ${unit}`} />
                  )}
                </g>
              ))}
            </svg>
            {run1 && run1 !== "failed" && <p>Coloured lines are yours. White dashed lines are the app&apos;s.</p>}
          </div>
        )}

        <div className="card space-y-4">
          <h2 className="text-2xl text-navy">3. Run the test</h2>
          <p>{usable.length} of {items.length} photos are ready. This run makes {calls} paid AI calls.</p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
            Also test the earlier method, to compare before and after
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={!!busy || !usable.length} onClick={() => void run()}>Run test</button>
            <button type="button" className="btn-outline" disabled={!rows.length} onClick={exportCsv}>Download results</button>
            <button type="button" className="btn-outline" onClick={() => save("palm-marks.json", JSON.stringify(marks), "application/json")}>Save marks</button>
            <label className="btn-outline cursor-pointer">
              Load marks
              <input type="file" accept="application/json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importMarks(f); e.target.value = ""; }} />
            </label>
          </div>
          {busy && <p role="status">{busy}</p>}
          {notice && <p role="alert" className="field-error">{notice}</p>}
          {(Object.keys(METHODS) as Method[]).reverse().map((m) => <Result key={m} rows={rows} method={m} />)}
          {rows.length > 0 && (
            <p className="text-sm text-ink/70">
              A line is correct if it overlaps your marks by at least {pct(PASS_F1)}, allowing {pct(TOLERANCE)} of the palm&apos;s width, or if the app rightly draws nothing. {failures > 0 && `${failures} failed run(s) are left out. `}
              Likely range is the 95% interval, which narrows as you add photos.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

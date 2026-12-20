"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ClipboardCopy, Flame, Info, Plane, TriangleAlert } from "lucide-react";
import MobilePreview from "@/components/MobilePreview";
import {
  PRESETS,
  PRESET_LIST,
  TRIAL_DAYS,
  buildBrief,
  computeFunnel,
  int,
  pct,
  rankExperiments,
  signedUsd,
  usd,
  type Airport,
  type AnchorMode,
  type CohortId,
  type Destination,
  type FunnelInputs,
  type GateMode,
  type LeverValues,
} from "@/lib/funnelEngine";

type SliderKind = "int" | "pct" | "usd";

interface SliderDef {
  key: keyof LeverValues;
  label: string;
  min: number;
  max: number;
  step: number;
  kind: SliderKind;
  eff?: "quiz" | "trial" | "paid" | "share";
}

const SLIDERS: SliderDef[] = [
  { key: "installs", label: "Monthly installs", min: 1000, max: 150000, step: 500, kind: "int" },
  { key: "quizCompletion", label: "Onboarding quiz completion", min: 30, max: 98, step: 0.5, kind: "pct", eff: "quiz" },
  { key: "viewToTrial", label: "Paywall view-to-trial", min: 2, max: 35, step: 0.1, kind: "pct", eff: "trial" },
  { key: "trialToPaid", label: "Trial-to-paid", min: 15, max: 75, step: 0.5, kind: "pct", eff: "paid" },
  { key: "annualShare", label: "Annual plan share", min: 10, max: 95, step: 1, kind: "pct", eff: "share" },
  { key: "annualPrice", label: "Annual price", min: 19.99, max: 119.99, step: 1, kind: "usd" },
  { key: "weeklyPrice", label: "Weekly price", min: 2.99, max: 14.99, step: 0.5, kind: "usd" },
  { key: "refundChurn", label: "Refund / churn", min: 0, max: 25, step: 0.5, kind: "pct" },
];

function fmtValue(kind: SliderKind, v: number): string {
  if (kind === "int") return int(v);
  if (kind === "usd") return usd(v, true);
  return pct(v);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
            value === o.id ? "bg-emerald-400 text-zinc-950" : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone = "emerald",
  className = "",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "emerald" | "amber";
  className?: string;
}) {
  return (
    <div className={`rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 ${className}`}>
      <div className="text-xs text-zinc-400">{label}</div>
      <div className={`font-data mt-1 text-3xl font-bold ${tone === "amber" ? "text-amber-400" : "text-emerald-400"}`}>{value}</div>
      <div className="mt-1 text-xs text-zinc-500">{sub}</div>
    </div>
  );
}

export default function Page() {
  const [cohort, setCohort] = useState<CohortId>("viral");
  const [levers, setLevers] = useState<LeverValues>({ ...PRESETS.viral.levers });
  const [gate, setGate] = useState<GateMode>("hard");
  const [anchor, setAnchor] = useState<AnchorMode>("standard");
  const [airport, setAirport] = useState<Airport>("JFK");
  const [destinations, setDestinations] = useState<Destination[]>(["Tokyo"]);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const inputs: FunnelInputs = useMemo(() => ({ ...levers, cohort, gate, anchor }), [levers, cohort, gate, anchor]);
  const out = useMemo(() => computeFunnel(inputs), [inputs]);
  const ctx = useMemo(
    () => ({ airport, destination: (destinations[0] ?? "Tokyo") as Destination }),
    [airport, destinations],
  );
  const experiments = useMemo(() => rankExperiments(inputs, ctx), [inputs, ctx]);
  const preset = PRESETS[cohort];

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((msg: string, ok: boolean) => {
    setToast({ msg, ok });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const handleCopy = useCallback(async () => {
    const ok = await copyText(buildBrief(inputs, out, experiments, ctx));
    showToast(ok ? "Experiment brief copied to clipboard" : "Copy failed. Select the experiments and copy manually.", ok);
  }, [inputs, out, experiments, ctx, showToast]);

  function pickCohort(id: CohortId) {
    setCohort(id);
    setLevers({ ...PRESETS[id].levers });
  }

  function setLever(key: keyof LeverValues, v: number) {
    setLevers((prev) => ({ ...prev, [key]: v }));
  }

  const installs = Math.max(out.stages[0].count, 1);
  const teaserNote = `Quiz x${preset.teaser.quiz.toFixed(2)}, view-to-trial x${preset.teaser.trial.toFixed(2)} for this cohort`;

  return (
    <div className="min-h-screen bg-[#09090B]">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#09090B]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <Plane className="h-5 w-5 text-emerald-400" aria-hidden />
            <span className="font-data text-sm font-bold text-white">rift-revenue-lab</span>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              Built for @RiftTravel
            </span>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-center">
            {PRESET_LIST.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pickCohort(p.id)}
                aria-pressed={cohort === p.id}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  cohort === p.id
                    ? "border-emerald-400 bg-emerald-400/10 text-emerald-300"
                    : "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-2 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
          >
            <ClipboardCopy className="h-4 w-4" aria-hidden />
            Copy Ship-Ready Experiment Brief
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Placeholder banner */}
          <div className="flex items-start gap-3 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">Placeholder numbers.</span> Every rate and benchmark here is a modeled guess, not Rift data. Drop in Rift&apos;s real
              funnel with the sliders and the experiment ranking reshuffles on its own.
            </p>
          </div>

          {/* What I noticed */}
          <section className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 p-4">
            <h2 className="text-sm font-semibold text-emerald-300">What I noticed about Rift&apos;s paywall</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              A Play Store reviewer says Rift runs a long survey and then shows the paywall with no free version and no preview of results. If that is still how
              it works, this is the exact leak a teaser gate plugs: show one real fare first, then ask. Flip the gate below and watch the dollars move.
            </p>
          </section>

          <p className="text-sm text-zinc-400">
            {preset.label}: {preset.tagline}. Slider values are hard-gate baselines; the toggles layer on top.
          </p>

          {/* KPIs */}
          <section aria-label="Revenue outputs" className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <Kpi className="md:col-span-2" label="New paid subscribers / mo" value={int(out.newPaid)} sub={`${int(out.annualSubs)} annual, ${int(out.weeklySubs)} weekly`} />
            <Kpi className="md:col-span-2" label="Day-30 realized cash" value={usd(out.d30Cash)} sub="Net of 15% store fee and refunds" />
            <Kpi className="col-span-2 md:col-span-2" label="12-month net LTV / paid sub" value={usd(out.ltv12PerSub, true)} sub={`${usd(out.ltv12Total)} cohort 12-mo net`} />
            <Kpi className="md:col-span-3" label="Revenue per install (D30)" value={usd(out.rpiD30, true)} sub={`${usd(out.rpi12, true)} over 12 months`} />
            <Kpi
              className="col-span-2 md:col-span-3"
              tone="amber"
              label="Uncaptured vs top-decile benchmark"
              value={`${usd(out.uncaptured)}/mo`}
              sub={`Benchmark D30 cash ${usd(out.benchmarkD30)} at the same traffic and prices`}
            />
          </section>

          {/* Product toggles */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <h2 className="text-sm font-semibold text-white">Rift product levers</h2>
            <div className="mt-3 grid gap-5 md:grid-cols-2">
              <div>
                <div className="mb-2 text-xs text-zinc-400">Paywall gate timing</div>
                <Segmented<GateMode>
                  value={gate}
                  onChange={setGate}
                  options={[
                    { id: "hard", label: "Hard gate before deals" },
                    { id: "teaser", label: "Teaser gate" },
                  ]}
                />
                <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                  {gate === "teaser"
                    ? `Shows 1 blurred secret fare from the home airport. ${teaserNote}.`
                    : "Paywall appears before any deal is shown. Baseline rates."}
                </p>
              </div>
              <div>
                <div className="mb-2 text-xs text-zinc-400">Anchor framing</div>
                <Segmented<AnchorMode>
                  value={anchor}
                  onChange={setAnchor}
                  options={[
                    { id: "standard", label: "Standard price anchor" },
                    { id: "savings", label: "Savings-anchored" },
                  ]}
                />
                <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                  {anchor === "savings"
                    ? `${usd(levers.annualPrice, true)}/yr vs $340 avg 1st flight saved (placeholder figure). Annual share x1.20, view-to-trial x1.08.`
                    : "Annual price shown as a per-week equivalent. Baseline rates."}
                </p>
              </div>
            </div>
          </section>

          {/* Experiments */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" aria-hidden />
              <h2 className="text-sm font-semibold text-white">Top 3 growth experiments, ranked by monthly dollar lift</h2>
            </div>
            <ol className="mt-4 space-y-4">
              {experiments.map((e, idx) => (
                <li key={e.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      <span className="font-data mr-2 text-emerald-400">#{idx + 1}</span>
                      {e.title}
                    </h3>
                    <div className="text-right">
                      <div className={`font-data text-sm font-bold ${e.liftD30 < 0 ? "text-amber-400" : "text-emerald-400"}`}>{signedUsd(e.liftD30)}/mo</div>
                      <div className={`text-[11px] ${e.lift12 < 0 ? "text-amber-300" : "text-zinc-500"}`}>
                        Day-30 cash, {signedUsd(e.lift12)} 12-mo net
                      </div>
                    </div>
                  </div>
                  {e.warning && (
                    <p className="mt-2 flex items-start gap-2 rounded border border-amber-400/30 bg-amber-400/10 p-2 text-[11px] leading-relaxed text-amber-200">
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      {e.warning}
                    </p>
                  )}
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    <span className="font-semibold text-zinc-200">Hypothesis: </span>
                    {e.hypothesis}
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    <span className="font-semibold text-zinc-200">Target metric: </span>
                    {e.metric}
                  </p>
                  <div className="font-data mt-3 space-y-1 rounded border border-zinc-800 bg-zinc-900 p-3 text-[11px] leading-relaxed text-zinc-300">
                    {e.copy.map((c) => (
                      <div key={c}>{c}</div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-start gap-2 text-[11px] text-zinc-500">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden />
              Lifts are modeled priors from the engine&apos;s assumptions, not measured results. Run them as A/B tests with a {TRIAL_DAYS}-day trial cohort.
            </p>
          </section>

          {/* Funnel chart */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Funnel drop-off</h2>
              <span className="text-[11px] text-zinc-500">
                Bar length is square-root scaled so late stages stay visible. Amber tick marks the top-decile funnel.
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {out.stages.map((st, idx) => {
                const prev = idx > 0 ? out.stages[idx - 1].count : st.count;
                const drop = idx > 0 && prev > 0 ? (1 - st.count / prev) * 100 : 0;
                const width = Math.max(1.5, Math.sqrt(st.count / installs) * 100);
                const benchWidth = Math.max(1.5, Math.sqrt(out.benchmarkStages[idx].count / installs) * 100);
                return (
                  <div key={st.key}>
                    <div className="mb-1 flex items-baseline justify-between text-xs">
                      <span className="text-zinc-300">{st.label}</span>
                      <span className="font-data text-zinc-400">
                        <span className="font-semibold text-white">{int(st.count)}</span>
                        {idx > 0 && <span className="ml-2 text-amber-300">-{drop.toFixed(0)}%</span>}
                      </span>
                    </div>
                    <div className="relative h-5 rounded bg-zinc-900">
                      <div className="h-full rounded bg-emerald-400/80 transition-[width] duration-300" style={{ width: `${width}%` }} />
                      <div
                        className="absolute top-[-3px] h-[26px] w-[2px] bg-amber-400"
                        style={{ left: `${Math.min(benchWidth, 100)}%` }}
                        title={`Top-decile: ${int(out.benchmarkStages[idx].count)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sliders (collapsed) */}
          <details className="group rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-white">Plug in Rift&apos;s real numbers (funnel sliders)</summary>
            <div className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
              {SLIDERS.map((sl) => {
                const v = levers[sl.key];
                const eff = sl.eff ? out.rates[sl.eff] : null;
                const showEff = eff !== null && Math.abs(eff - v) > 0.05;
                return (
                  <div key={sl.key}>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor={`sl-${sl.key}`} className="text-xs text-zinc-300">
                        {sl.label}
                      </label>
                      <span className="font-data text-sm font-semibold text-white">{fmtValue(sl.kind, v)}</span>
                    </div>
                    <input
                      id={`sl-${sl.key}`}
                      type="range"
                      min={sl.min}
                      max={sl.max}
                      step={sl.step}
                      value={v}
                      onChange={(e) => setLever(sl.key, Number(e.target.value))}
                      className="mt-2 h-2 w-full cursor-pointer accent-emerald-400"
                    />
                    <div className="mt-1 h-4 text-[11px] text-amber-300">
                      {showEff && eff !== null ? `Effective with toggles: ${pct(eff)}` : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          </details>

          {/* Real vs modeled */}
          <details className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-white">What is real and what is modeled</summary>
            <div className="mt-3 grid gap-4 text-xs leading-relaxed text-zinc-400 md:grid-cols-2">
              <div>
                <div className="mb-1 font-semibold text-emerald-300">From Rift&apos;s public listings</div>
                <ul className="list-disc space-y-1 pl-4">
                  <li>Positioned as &quot;Secret Flights&quot;: save up to 90% vs Skyscanner and Google Flights.</li>
                  <li>Rift Pro waives booking and processing fees.</li>
                  <li>App Store lists several yearly price points, from $22.99 to $69.99, plus non-yearly &quot;Unlimited&quot; plans at $12.99 to $22.99. $59.99/yr is one of them.</li>
                  <li>One Play Store review describes a long survey followed by a paywall with no free version.</li>
                </ul>
              </div>
              <div>
                <div className="mb-1 font-semibold text-amber-300">Modeled guesses</div>
                <ul className="list-disc space-y-1 pl-4">
                  <li>Every conversion rate, benchmark and traffic volume.</li>
                  <li>The weekly plan and its price. The listing does not say whether the non-yearly plans are weekly or monthly.</li>
                  <li>The $340 average first-flight saving and the 3-day trial.</li>
                  <li>Weekly retention and the 15% store fee.</li>
                </ul>
              </div>
            </div>
          </details>
        </div>

        {/* Phone column */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <MobilePreview
            airport={airport}
            onAirportChange={setAirport}
            destinations={destinations}
            onDestinationsChange={setDestinations}
            gate={gate}
            anchor={anchor}
            annualPrice={levers.annualPrice}
            weeklyPrice={levers.weeklyPrice}
          />
          <p className="mx-auto mt-3 max-w-[320px] text-center text-[11px] text-zinc-500">
            The paywall screen mirrors the gate, anchor and prices set on the left.
          </p>
        </aside>
      </main>

      {/* Toast */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {toast && (
          <div
            className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
              toast.ok
                ? "border-emerald-400/50 bg-zinc-900 text-emerald-300"
                : "border-amber-400/50 bg-zinc-900 text-amber-300"
            }`}
          >
            {toast.ok ? <Check className="h-4 w-4" aria-hidden /> : <TriangleAlert className="h-4 w-4" aria-hidden />}
            {toast.msg}
          </div>
        )}
      </div>
    </div>
  );
}

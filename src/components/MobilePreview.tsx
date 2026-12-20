"use client";

import { useEffect, useState } from "react";
import { Bell, Check, Loader2, Lock, Plane, ShieldCheck } from "lucide-react";
import {
  AIRPORTS,
  AVG_FIRST_FLIGHT_SAVED,
  DESTINATIONS,
  TRIAL_DAYS,
  fareFor,
  savingsFor,
  usd,
  type Airport,
  type AnchorMode,
  type Destination,
  type GateMode,
} from "@/lib/funnelEngine";

interface MobilePreviewProps {
  airport: Airport;
  onAirportChange: (a: Airport) => void;
  destinations: Destination[];
  onDestinationsChange: (d: Destination[]) => void;
  gate: GateMode;
  anchor: AnchorMode;
  annualPrice: number;
  weeklyPrice: number;
}

type Plan = "annual" | "weekly";

const STEP_LABELS = ["Hook", "Scan", "Paywall"];

export default function MobilePreview({
  airport,
  onAirportChange,
  destinations,
  onDestinationsChange,
  gate,
  anchor,
  annualPrice,
  weeklyPrice,
}: MobilePreviewProps) {
  const [step, setStep] = useState(0);
  const [plan, setPlan] = useState<Plan>("annual");
  const [progress, setProgress] = useState(0);

  const destList = destinations.length > 0 ? destinations : (["Tokyo"] as Destination[]);
  const primary = destList[0];
  const fare = fareFor(airport, primary);
  const savings = savingsFor(airport, destinations);

  useEffect(() => {
    if (step !== 1) return;
    const start = performance.now();
    const duration = 3200;
    const id = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / duration);
      setProgress(p);
      if (p >= 1) window.clearInterval(id);
    }, 40);
    return () => window.clearInterval(id);
  }, [step, airport, destinations]);

  function goTo(next: number) {
    if (next === 1) setProgress(0);
    setStep(next);
  }

  function toggleDest(d: Destination) {
    onDestinationsChange(destinations.includes(d) ? destinations.filter((x) => x !== d) : [...destinations, d]);
  }

  const checklist = [
    `Scanning 400+ airlines from ${airport}`,
    `Checking live routes to ${destList.join(", ")}`,
    "Comparing against 12 months of fare history",
    "Flagging secret fares and price drops",
    "Calculating your annual savings",
  ];

  const perWeek = annualPrice / 52;
  const billed = plan === "annual" ? `${usd(annualPrice, true)}` : `${usd(weeklyPrice, true)}`;
  const scanDone = progress >= 1;
  const shownSavings = Math.round(savings * Math.min(1, progress));

  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="mb-3 flex items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1">
        {STEP_LABELS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => goTo(idx)}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
              step === idx ? "bg-emerald-400 text-zinc-950" : "text-zinc-400 hover:text-zinc-100"
            }`}
            aria-current={step === idx ? "step" : undefined}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      {/* iPhone frame */}
      <div className="relative mx-auto h-[680px] w-[320px] rounded-[48px] border border-zinc-700 bg-zinc-950 p-[10px] shadow-[0_0_0_2px_#18181b,0_30px_80px_-20px_rgba(16,185,129,0.25)]">
        <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[38px] bg-[#0c0c0f]">
          <div className="pointer-events-none absolute left-1/2 top-2 z-20 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" />
          <div className="z-10 flex items-center justify-between px-6 pb-1 pt-3 text-[11px] font-semibold text-zinc-300">
            <span>9:41</span>
            <span className="text-zinc-500">5G</span>
          </div>

          <div className="flex gap-1 px-5 pb-2 pt-3">
            {[0, 1, 2].map((s) => (
              <div key={s} className={`h-[3px] flex-1 rounded-full ${s <= step ? "bg-emerald-400" : "bg-zinc-800"}`} />
            ))}
          </div>

          <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-6">
            {step === 0 && (
              <div className="flex min-h-full flex-col">
                <div className="mt-4 flex items-center gap-2 text-emerald-400">
                  <Plane className="h-4 w-4" aria-hidden />
                  <span className="text-xs font-semibold">Rift</span>
                </div>
                <h2 className="mt-3 text-[26px] font-bold leading-tight text-white">Where are you flying from?</h2>
                <p className="mt-2 text-[13px] leading-snug text-zinc-400">
                  We scan for secret fares out of your home airport and ping you before they vanish.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-2">
                  {AIRPORTS.map((a) => (
                    <button
                      key={a.code}
                      type="button"
                      onClick={() => onAirportChange(a.code)}
                      className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                        airport === a.code
                          ? "border-emerald-400 bg-emerald-400/10"
                          : "border-zinc-800 bg-zinc-900 hover:border-zinc-600"
                      }`}
                      aria-pressed={airport === a.code}
                    >
                      <div className="font-data text-lg font-bold text-white">{a.code}</div>
                      <div className="text-[11px] text-zinc-400">{a.city}</div>
                    </button>
                  ))}
                </div>

                <p className="mt-5 text-[13px] font-semibold text-zinc-200">Dream destinations</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DESTINATIONS.map((d) => {
                    const on = destinations.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDest(d)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          on
                            ? "border-amber-400 bg-amber-400/15 text-amber-300"
                            : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
                        }`}
                        aria-pressed={on}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => goTo(1)}
                  className="mt-auto rounded-2xl bg-emerald-400 py-3.5 text-sm font-bold text-zinc-950 transition-colors hover:bg-emerald-300"
                >
                  Find my deals
                </button>
              </div>
            )}

            {step === 1 && (
              <div className="flex min-h-full flex-col">
                <h2 className="mt-4 text-[22px] font-bold leading-tight text-white">Scanning live routes from {airport}</h2>
                <ul className="mt-5 space-y-3">
                  {checklist.map((item, idx) => {
                    const done = progress >= (idx + 1) / checklist.length;
                    const active = !done && progress >= idx / checklist.length;
                    return (
                      <li key={item} className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            done ? "border-emerald-400 bg-emerald-400 text-zinc-950" : "border-zinc-700 text-zinc-500"
                          }`}
                        >
                          {done ? (
                            <Check className="h-3 w-3" aria-hidden />
                          ) : active ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          ) : null}
                        </span>
                        <span className={`text-[13px] leading-snug ${done ? "text-zinc-100" : active ? "text-zinc-300" : "text-zinc-600"}`}>
                          {item}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-center">
                  <div className="font-data text-[40px] font-bold leading-none text-emerald-400">${shownSavings}/yr</div>
                  <div className="mt-2 text-xs text-zinc-400">in hidden fare drops found</div>
                </div>

                <button
                  type="button"
                  onClick={() => goTo(2)}
                  disabled={!scanDone}
                  className="mt-auto rounded-2xl bg-emerald-400 py-3.5 text-sm font-bold text-zinc-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  {scanDone ? "See my deals" : "Scanning..."}
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col">
                <h2 className="mt-3 text-[21px] font-bold leading-tight text-white">
                  {anchor === "savings" ? "Pays for itself on your first flight" : "Unlock every secret fare from your airport"}
                </h2>

                {/* secret fare card */}
                <div className="relative mt-3 overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-zinc-900 to-zinc-950 p-3">
                  <div className="flex items-center justify-between text-[10px] text-amber-300">
                    <span className="font-semibold">Secret fare, live now</span>
                    <span className="flex items-center gap-1">
                      <Lock className="h-3 w-3" aria-hidden />
                      Pro
                    </span>
                  </div>
                  <div className={`mt-2 select-none ${gate === "hard" ? "blur-[6px]" : ""}`} aria-hidden={gate === "hard"}>
                    <div className="text-[13px] font-semibold text-white">
                      {airport} → {fare.city} Roundtrip
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className={`font-data text-2xl font-bold text-emerald-400 ${gate === "teaser" ? "blur-[7px]" : ""}`}>
                        {usd(fare.deal)}
                      </span>
                      <span className="text-[11px] text-zinc-400">Google Flights {usd(fare.normal)}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-zinc-500">
                    {gate === "teaser"
                      ? "One live fare from your airport. Unlock to see the price and book."
                      : "Start your trial to reveal this fare and the rest."}
                  </p>
                </div>

                {/* Plan selector */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPlan("annual")}
                    className={`relative rounded-xl border p-3 text-left transition-colors ${
                      plan === "annual" ? "border-emerald-400 bg-emerald-400/10" : "border-zinc-800 bg-zinc-900"
                    }`}
                    aria-pressed={plan === "annual"}
                  >
                    <span className="absolute -top-2 right-2 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-bold text-zinc-950">
                      Best value
                    </span>
                    <div className="text-[11px] text-zinc-400">Annual</div>
                    <div className="font-data text-base font-bold text-white">{usd(annualPrice, true)}/yr</div>
                    {anchor === "savings" ? (
                      <div className="mt-1 text-[10px] leading-tight text-emerald-300">
                        vs {usd(AVG_FIRST_FLIGHT_SAVED)} avg 1st flight saved
                      </div>
                    ) : (
                      <div className="mt-1 text-[10px] text-zinc-500">{usd(perWeek, true)}/wk</div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlan("weekly")}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      plan === "weekly" ? "border-emerald-400 bg-emerald-400/10" : "border-zinc-800 bg-zinc-900"
                    }`}
                    aria-pressed={plan === "weekly"}
                  >
                    <div className="text-[11px] text-zinc-400">Weekly</div>
                    <div className="font-data text-base font-bold text-white">{usd(weeklyPrice, true)}/wk</div>
                    <div className="mt-1 text-[10px] text-zinc-500">Cancel anytime</div>
                  </button>
                </div>

                <p className="mt-3 flex items-center gap-2 text-[11px] text-zinc-300">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden />
                  Rift Pro: no booking or processing fees
                </p>

                {/* Trial timeline */}
                <div className="mt-4 space-y-0">
                  {[
                    { icon: <Check className="h-3 w-3" aria-hidden />, title: "Today", body: "Unlock every fare. Pay nothing." },
                    { icon: <Bell className="h-3 w-3" aria-hidden />, title: "Day 2 reminder", body: "We alert you before your trial ends." },
                    { icon: <ShieldCheck className="h-3 w-3" aria-hidden />, title: `Day ${TRIAL_DAYS} billing`, body: `You are billed ${billed}. Cancel anytime before.` },
                  ].map((row, idx, arr) => (
                    <div key={row.title} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-zinc-950">{row.icon}</span>
                        {idx < arr.length - 1 && <span className="h-6 w-px bg-zinc-700" />}
                      </div>
                      <div className="pb-2">
                        <div className="text-xs font-semibold text-zinc-100">{row.title}</div>
                        <div className="text-[11px] leading-snug text-zinc-400">{row.body}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="mt-3 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-zinc-950 shadow-[0_8px_30px_-8px_rgba(52,211,153,0.7)] transition-colors hover:bg-emerald-300"
                >
                  Start my {TRIAL_DAYS}-day free trial
                </button>
                <p className="mt-2 text-center text-[10px] text-zinc-500">
                  {TRIAL_DAYS} days free, then {billed}
                  {plan === "annual" ? "/yr" : "/wk"}. Cancel anytime.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

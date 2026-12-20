/**
 * Rift funnel & cohort engine.
 * Pure, deterministic TypeScript. No I/O, no randomness, no external dependencies.
 * Percent values are expressed on a 0-100 scale.
 */

export type GateMode = "hard" | "teaser";
export type AnchorMode = "standard" | "savings";
export type CohortId = "viral" | "search" | "creator";

export const AIRPORTS = [
  { code: "JFK", city: "New York" },
  { code: "LAX", city: "Los Angeles" },
  { code: "LHR", city: "London" },
  { code: "ORD", city: "Chicago" },
] as const;
export type Airport = (typeof AIRPORTS)[number]["code"];

export const DESTINATIONS = ["Tokyo", "Europe", "Bali"] as const;
export type Destination = (typeof DESTINATIONS)[number];

export interface LeverValues {
  installs: number;
  quizCompletion: number;
  viewToTrial: number;
  trialToPaid: number;
  annualShare: number;
  annualPrice: number;
  weeklyPrice: number;
  refundChurn: number;
}

export interface FunnelInputs extends LeverValues {
  cohort: CohortId;
  gate: GateMode;
  anchor: AnchorMode;
}

export interface CohortPreset {
  id: CohortId;
  label: string;
  tagline: string;
  levers: LeverValues;
  /** Relative multipliers applied when the teaser gate is on. */
  teaser: { quiz: number; trial: number };
  /** Top-decile consumer subscription benchmark funnel for this traffic type. */
  benchmark: { quiz: number; trial: number; paid: number; share: number };
}

/* ------------------------------ constants ------------------------------ */

export const PLATFORM_FEE = 0.15;
export const PAYWALL_REACH = 0.94;
export const TRIAL_DAYS = 3;
export const AVG_FIRST_FLIGHT_SAVED = 340;
const ANCHOR_LIFT = { share: 1.2, trial: 1.08 };
const CAPS = { quiz: 98, trial: 45, paid: 90, share: 95 };

export const PRESETS: Record<CohortId, CohortPreset> = {
  viral: {
    id: "viral",
    label: "TikTok / Reels Viral Spike",
    tagline: "65k installs, low intent, leaks hard if the wall hits early",
    levers: {
      installs: 65000,
      quizCompletion: 54,
      viewToTrial: 7.5,
      trialToPaid: 34,
      annualShare: 38,
      annualPrice: 59.99,
      weeklyPrice: 6.99,
      refundChurn: 9,
    },
    teaser: { quiz: 1.22, trial: 1.3 },
    benchmark: { quiz: 80, trial: 13, paid: 40, share: 68 },
  },
  search: {
    id: "search",
    label: "High-Intent Search & Referral",
    tagline: "18k installs, high intent, strong trial-to-paid",
    levers: {
      installs: 18000,
      quizCompletion: 81,
      viewToTrial: 15,
      trialToPaid: 47,
      annualShare: 58,
      annualPrice: 59.99,
      weeklyPrice: 6.99,
      refundChurn: 6,
    },
    teaser: { quiz: 1.05, trial: 1.12 },
    benchmark: { quiz: 88, trial: 19, paid: 52, share: 72 },
  },
  creator: {
    id: "creator",
    label: "Creator Deal Drop Campaign",
    tagline: "35k installs, mid-high intent",
    levers: {
      installs: 35000,
      quizCompletion: 68,
      viewToTrial: 11,
      trialToPaid: 40,
      annualShare: 47,
      annualPrice: 59.99,
      weeklyPrice: 6.99,
      refundChurn: 8,
    },
    teaser: { quiz: 1.12, trial: 1.2 },
    benchmark: { quiz: 84, trial: 16, paid: 46, share: 70 },
  },
};

export const PRESET_LIST: CohortPreset[] = [PRESETS.viral, PRESETS.search, PRESETS.creator];

/* ------------------------------ formatting ----------------------------- */

const usdFmt0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdFmt2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function usd(n: number, cents = false): string {
  return cents ? usdFmt2.format(n) : usdFmt0.format(n);
}
export function signedUsd(n: number): string {
  return `${n < 0 ? "-" : "+"}${usd(Math.abs(n))}`;
}
export function int(n: number): string {
  return intFmt.format(n);
}
export function pct(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/* ------------------------------ travel data ---------------------------- */

const DEST_FARES: Record<Destination, { city: string; deal: number; normal: number }> = {
  Tokyo: { city: "Tokyo", deal: 389, normal: 1120 },
  Europe: { city: "Paris", deal: 426, normal: 780 },
  Bali: { city: "Bali", deal: 512, normal: 1480 },
};
const AIRPORT_MULT: Record<Airport, number> = { JFK: 1, LAX: 1.04, LHR: 0.96, ORD: 1.02 };
const AIRPORT_SAVINGS_BASE: Record<Airport, number> = { JFK: 635, LAX: 545, LHR: 675, ORD: 495 };

export interface Fare {
  city: string;
  deal: number;
  normal: number;
}

export function fareFor(airport: Airport, dest: Destination): Fare {
  const f = DEST_FARES[dest];
  const m = AIRPORT_MULT[airport];
  return { city: f.city, deal: Math.round(f.deal * m), normal: Math.round(f.normal * m) };
}

export function savingsFor(airport: Airport, destinations: readonly Destination[]): number {
  return AIRPORT_SAVINGS_BASE[airport] + 45 * destinations.length;
}

/* ---------------------------- funnel mathematics ----------------------- */

export interface Rates {
  quiz: number;
  trial: number;
  paid: number;
  share: number;
}

/** Slider values (hard-gate baseline) after the gate and anchor toggles. */
export function effectiveRates(i: FunnelInputs): Rates {
  const p = PRESETS[i.cohort];
  let quiz = i.quizCompletion;
  let trial = i.viewToTrial;
  const paid = i.trialToPaid;
  let share = i.annualShare;
  if (i.gate === "teaser") {
    quiz *= p.teaser.quiz;
    trial *= p.teaser.trial;
  }
  if (i.anchor === "savings") {
    share *= ANCHOR_LIFT.share;
    trial *= ANCHOR_LIFT.trial;
  }
  return {
    quiz: Math.min(quiz, CAPS.quiz),
    trial: Math.min(trial, CAPS.trial),
    paid: Math.min(paid, CAPS.paid),
    share: Math.min(share, CAPS.share),
  };
}

interface UnitEconomics {
  annualD30: number;
  annual12: number;
  weeklyD30: number;
  weekly12: number;
}

/** Net cash per paid subscriber, after refunds and the store fee. */
function unitEconomics(annualPrice: number, weeklyPrice: number, refundChurnPct: number): UnitEconomics {
  const r = refundChurnPct / 100;
  const survival = clamp(1 - (0.07 + r * 0.5), 0.05, 0.99);
  const sum = (n: number) => (1 - Math.pow(survival, n)) / (1 - survival);
  const net = 1 - PLATFORM_FEE;
  const annual = annualPrice * (1 - r) * net;
  return {
    annualD30: annual,
    annual12: annual,
    weeklyD30: Math.max(0, weeklyPrice * sum(4) - weeklyPrice * r) * net,
    weekly12: Math.max(0, weeklyPrice * sum(52) - weeklyPrice * r) * net,
  };
}

export interface Stage {
  key: "installs" | "quiz" | "paywall" | "trial" | "paid";
  label: string;
  count: number;
}

interface Core {
  stages: Stage[];
  annualSubs: number;
  weeklySubs: number;
  newPaid: number;
  d30Cash: number;
  ltv12Total: number;
}

function core(
  installs: number,
  rates: Rates,
  prices: { annualPrice: number; weeklyPrice: number; refundChurn: number },
): Core {
  const quizDone = (installs * rates.quiz) / 100;
  const views = quizDone * PAYWALL_REACH;
  const trials = (views * rates.trial) / 100;
  const paid = (trials * rates.paid) / 100;
  const annualSubs = (paid * rates.share) / 100;
  const weeklySubs = paid - annualSubs;
  const ue = unitEconomics(prices.annualPrice, prices.weeklyPrice, prices.refundChurn);
  return {
    stages: [
      { key: "installs", label: "Installs", count: installs },
      { key: "quiz", label: "Finished onboarding quiz", count: quizDone },
      { key: "paywall", label: "Saw paywall", count: views },
      { key: "trial", label: "Started trial", count: trials },
      { key: "paid", label: "Converted to paid", count: paid },
    ],
    annualSubs,
    weeklySubs,
    newPaid: paid,
    d30Cash: annualSubs * ue.annualD30 + weeklySubs * ue.weeklyD30,
    ltv12Total: annualSubs * ue.annual12 + weeklySubs * ue.weekly12,
  };
}

export interface FunnelOutputs {
  rates: Rates;
  stages: Stage[];
  benchmarkStages: Stage[];
  annualSubs: number;
  weeklySubs: number;
  newPaid: number;
  d30Cash: number;
  ltv12Total: number;
  ltv12PerSub: number;
  rpiD30: number;
  rpi12: number;
  benchmarkD30: number;
  uncaptured: number;
}

export function computeFunnel(i: FunnelInputs): FunnelOutputs {
  const rates = effectiveRates(i);
  const prices = { annualPrice: i.annualPrice, weeklyPrice: i.weeklyPrice, refundChurn: i.refundChurn };
  const cur = core(i.installs, rates, prices);
  const b = PRESETS[i.cohort].benchmark;
  const bench = core(i.installs, { quiz: b.quiz, trial: b.trial, paid: b.paid, share: b.share }, prices);
  const installs = Math.max(i.installs, 1);
  return {
    rates,
    stages: cur.stages,
    benchmarkStages: bench.stages,
    annualSubs: cur.annualSubs,
    weeklySubs: cur.weeklySubs,
    newPaid: cur.newPaid,
    d30Cash: cur.d30Cash,
    ltv12Total: cur.ltv12Total,
    ltv12PerSub: cur.newPaid > 0 ? cur.ltv12Total / cur.newPaid : 0,
    rpiD30: cur.d30Cash / installs,
    rpi12: cur.ltv12Total / installs,
    benchmarkD30: bench.d30Cash,
    uncaptured: Math.max(0, bench.d30Cash - cur.d30Cash),
  };
}

/* ------------------------------- experiments --------------------------- */

export interface ExperimentContext {
  airport: Airport;
  destination: Destination;
}

export interface Experiment {
  id: string;
  title: string;
  hypothesis: string;
  metric: string;
  copy: string[];
  liftD30: number;
  lift12: number;
  /** Set when an experiment trades 12-month value for faster cash. */
  warning?: string;
}

interface Candidate {
  id: string;
  title: string;
  hypothesis: string;
  metric: string;
  copy: string[];
  apply: (i: FunnelInputs) => FunnelInputs;
}

export function paywallHeadline(anchor: AnchorMode, annualPrice: number): string {
  return anchor === "savings"
    ? `Rift Pro pays for itself on your first flight. ${usd(annualPrice, true)}/yr vs ${usd(AVG_FIRST_FLIGHT_SAVED)} avg first flight saved.`
    : `Unlock every secret fare from your airport. ${usd(annualPrice, true)}/yr.`;
}

export function dayTwoPush(ctx: ExperimentContext): string {
  const f = fareFor(ctx.airport, ctx.destination);
  return `Live from ${ctx.airport}: ${f.city} roundtrip ${usd(f.deal)} (Google Flights: ${usd(f.normal)}). Your free trial ends tomorrow. Keep Rift to book it.`;
}

export function rankExperiments(i: FunnelInputs, ctx: ExperimentContext): Experiment[] {
  const f = fareFor(ctx.airport, ctx.destination);
  const savings = savingsFor(ctx.airport, [ctx.destination]);

  const candidates: Candidate[] = [
    {
      id: "route-scan-loader",
      title: "Personalized route-scan loading screen before the paywall",
      hypothesis: `Showing a live scan from the user's own airport, ending on a dollar savings estimate, raises perceived value right before the ask. Paywall view-to-trial moves ${i.viewToTrial.toFixed(1)}% to ${(i.viewToTrial * 1.1).toFixed(1)}% (+10% relative).`,
      metric: "Paywall view-to-trial (%)",
      copy: [
        `Scanning 400+ airlines from ${ctx.airport}...`,
        `Checking live routes to ${ctx.destination}...`,
        `${usd(savings)}/yr in hidden fare drops found`,
      ],
      apply: (x) => ({ ...x, viewToTrial: x.viewToTrial * 1.1 }),
    },
    {
      id: "day2-live-drop-push",
      title: "Day-2 trial push with a live drop from their airport",
      hypothesis: `Trial users who see a real fare on day 2 feel the product working before billing. Trial-to-paid moves ${i.trialToPaid.toFixed(1)}% to ${(i.trialToPaid * 1.09).toFixed(1)}% (+9% relative).`,
      metric: "Trial-to-paid (%)",
      copy: [`Title: Rift. ${ctx.airport} drop`, `Body: ${dayTwoPush(ctx)}`],
      apply: (x) => ({ ...x, trialToPaid: x.trialToPaid * 1.09 }),
    },
    {
      id: "teaser-gate",
      title: "Teaser gate: one blurred secret fare from the home airport",
      hypothesis: `Letting users see that a real deal exists, then gating the details, keeps more people through the quiz and into the trial. Cohort multipliers: quiz x${PRESETS[i.cohort].teaser.quiz.toFixed(2)}, view-to-trial x${PRESETS[i.cohort].teaser.trial.toFixed(2)}.`,
      metric: "Quiz completion (%) and paywall view-to-trial (%)",
      copy: [
        `Headline: We found a live fare from ${ctx.airport}`,
        `Card: ${ctx.airport} to ${f.city} roundtrip, price blurred, "Google Flights ${usd(f.normal)}" comparison visible`,
        "CTA: Unlock this fare free for 3 days",
      ],
      apply: (x) => ({ ...x, gate: "teaser" }),
    },
    {
      id: "savings-anchor",
      title: "Savings-anchored annual plan",
      hypothesis: `Anchoring the annual price against the average first-flight saving makes the annual plan the obvious pick. Annual share x${ANCHOR_LIFT.share.toFixed(2)}, view-to-trial x${ANCHOR_LIFT.trial.toFixed(2)}.`,
      metric: "Annual plan share (%) and paywall view-to-trial (%)",
      copy: [
        `Headline: ${paywallHeadline("savings", i.annualPrice)}`,
        `Annual card: ${usd(i.annualPrice, true)}/yr, "vs ${usd(AVG_FIRST_FLIGHT_SAVED)} avg 1st flight saved"`,
      ],
      apply: (x) => ({ ...x, anchor: "savings" }),
    },
    {
      id: "annual-first-selector",
      title: "Annual-first plan selector with weekly as the decoy",
      hypothesis: `Preselecting annual with a "Best value" badge and showing it as ${usd(i.annualPrice / 52, true)}/week pushes mix toward annual. Annual share ${i.annualShare.toFixed(0)}% to ${Math.min(i.annualShare + 10, 95).toFixed(0)}% (+10 pts).`,
      metric: "Annual plan share (%)",
      copy: [
        `Annual: Best value. ${usd(i.annualPrice, true)}/yr (${usd(i.annualPrice / 52, true)}/wk)`,
        `Weekly: ${usd(i.weeklyPrice, true)}/wk, smaller and unselected`,
      ],
      apply: (x) => ({ ...x, annualShare: Math.min(x.annualShare + 10, 95) }),
    },
  ];

  const base = computeFunnel(i);
  return candidates
    .map((c): Experiment => {
      const out = computeFunnel(c.apply(i));
      const liftD30 = out.d30Cash - base.d30Cash;
      const lift12 = out.ltv12Total - base.ltv12Total;
      return {
        id: c.id,
        title: c.title,
        hypothesis: c.hypothesis,
        metric: c.metric,
        copy: c.copy,
        liftD30,
        lift12,
        warning:
          liftD30 > 0 && lift12 < 0
            ? "Faster cash, lower 12-month value. Under the modeled weekly retention, a weekly subscriber who stays is worth more than an annual one. If real weekly churn is higher than modeled, this flips positive."
            : undefined,
      };
    })
    // Drop experiments that are already live (zero lift).
    .filter((e) => Math.abs(e.liftD30) >= 0.5 || Math.abs(e.lift12) >= 0.5)
    .sort((a, b) => b.liftD30 - a.liftD30)
    .slice(0, 3);
}

/* --------------------------------- brief ------------------------------- */

export function buildBrief(
  i: FunnelInputs,
  out: FunnelOutputs,
  experiments: Experiment[],
  ctx: ExperimentContext,
): string {
  const preset = PRESETS[i.cohort];
  const lines: string[] = [];
  lines.push("RIFT SHIP-READY EXPERIMENT BRIEF");
  lines.push(`Cohort: ${preset.label} (${int(i.installs)} installs/mo)`);
  lines.push(`Gate: ${i.gate === "teaser" ? "Teaser (1 blurred fare)" : "Hard gate before deals"} | Anchor: ${i.anchor === "savings" ? "Savings-anchored" : "Standard"}`);
  lines.push(`Prices: ${usd(i.annualPrice, true)}/yr, ${usd(i.weeklyPrice, true)}/wk | Refund/churn: ${i.refundChurn}%`);
  lines.push("");
  lines.push("CURRENT MODEL");
  lines.push(`- New paid subs/mo: ${int(out.newPaid)}`);
  lines.push(`- Day-30 realized cash: ${usd(out.d30Cash)}`);
  lines.push(`- 12-month net LTV per paid sub: ${usd(out.ltv12PerSub, true)}`);
  lines.push(`- Revenue per install (D30): ${usd(out.rpiD30, true)}`);
  lines.push(`- Uncaptured vs top-decile: ${usd(out.uncaptured)}/mo`);
  lines.push("");
  lines.push("EXPERIMENTS (ranked by incremental monthly Day-30 cash)");
  experiments.forEach((e, idx) => {
    lines.push("");
    lines.push(`${idx + 1}. ${e.title}  [${signedUsd(e.liftD30)}/mo D30, ${signedUsd(e.lift12)} 12-mo net]`);
    lines.push(`   Hypothesis: ${e.hypothesis}`);
    lines.push(`   Target metric: ${e.metric}`);
    lines.push("   Copy:");
    if (e.warning) lines.push(`   Watch: ${e.warning}`);
    e.copy.forEach((c) => lines.push(`   - ${c}`));
  });
  lines.push("");
  lines.push("PAYWALL HEADLINES");
  lines.push(`A (standard): ${paywallHeadline("standard", i.annualPrice)}`);
  lines.push(`B (savings anchor): ${paywallHeadline("savings", i.annualPrice)}`);
  lines.push("");
  lines.push("DAY-2 TRIAL PUSH");
  lines.push(dayTwoPush(ctx));
  return lines.join("\n");
}

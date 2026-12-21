# rift-revenue-lab
https://rift-revenue-lab.vercel.app/
This is a one-screen lab for the question that decides Rift's growth: **where does the paywall go, and how do we frame it?**

Move a lever on the left. The revenue math and the iPhone on the right both update.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

Deploy: push to GitHub, import in Vercel, click deploy. No env vars, no API keys, no network calls.

## What's in the box

- `src/lib/funnelEngine.ts` is a pure, deterministic TypeScript engine. Same inputs, same outputs.
- `src/components/MobilePreview.tsx` is the 3-screen prototype: airport hook, scanning screen, paywall.
- `src/app/page.tsx` is the dashboard, including the "Copy Ship-Ready Experiment Brief" button.

## Assumptions (all editable in the engine's constants)

- **Slider values are hard-gate baselines.** The teaser gate multiplies quiz completion and view-to-trial by cohort-specific factors (viral spike: x1.22 / x1.30; search: x1.05 / x1.12; creator: x1.12 / x1.20). The viral cohort leaks most when the wall comes early, so it gains most from a teaser.
- **Savings anchor** lifts annual share x1.20 and view-to-trial x1.08. Caps keep nothing absurd (quiz 98%, trial 45%, paid 90%, annual share 95%).
- **94% of quiz completers reach the paywall.**
- **Store fee is 15%** (Small Business Program). All cash and LTV outputs are net of it.
- **Annual** is one charge on day 3, minus refunds. **Weekly** bills on day 3, 10, 17, 24 inside the first 30 days. Weekly survival per week is `1 - (0.07 + 0.5 x refund/churn%)`. The refund hits the first charge.
- **Top-decile benchmarks** are per cohort (for example search: 88% quiz, 19% view-to-trial, 52% trial-to-paid, 72% annual share) at your current prices. "Uncaptured" is the Day-30 cash gap to that funnel.
- **Experiment lifts** come from re-running the engine with a modest relative change (loader +10% view-to-trial, Day-2 push +9% trial-to-paid, annual-first selector +10 pts annual share, plus the two toggles). They are priors to test, not promises. Experiments already live show $0 and drop out of the top 3.
- **Phone fares and savings** are illustrative: JFK to Tokyo shows $389 vs $1,120, and savings scale by airport and destinations picked.

Swap in real Rift numbers and the ranking will reshuffle itself.

## Update: what I checked on Rift's public listings

- Rift Pro waives booking and processing fees, and the store pages pitch "Secret Flights, up to 90% cheaper than Skyscanner and Google Flights." The phone paywall now says so and compares fares against Google Flights.
- The App Store lists several yearly price points ($22.99 to $69.99), so $59.99/yr is a real one. I could not confirm a weekly plan, so the weekly price is a modeled guess.
- A Play Store review complains about a long survey followed by a paywall with no free version. That is the leak the teaser gate targets. One review is anecdotal, so treat it as a lead.
- Experiments now show negative lifts honestly. The annual-first selector brings cash in faster but can lower 12-month value under the modeled weekly retention, and the card says so.

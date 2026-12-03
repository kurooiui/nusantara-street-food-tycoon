# Nusantara Street Food Tycoon

Entry for make.fun **"Make the best tycoon game"**
https://make.fun/bounty/best-tycoon-game-20261203-0400

> Turn one empty street plot into the most legendary food court in the
> archipelago — one plate of bakso at a time.

- **Prize:** $125.30 total, top 50 paid (1st $25.24, 50th $1.25), entry fee $0.25
- **Final deadline:** Friday 4 Dec 2026, 12:00 WITA (blind rounds; next round
  cutoff was 2026-12-03T16:00:00Z — submit early, resubmit better versions)
- **Status:** game complete and tested. **NOT yet submitted to make.fun** —
  see "How to submit" below.

## How to play

Serve it, then open http://localhost:8080 (desktop Chrome):

```sh
node serve.ts            # or: bun serve.ts
```

Or just open `game/index.html` directly in a browser (double-click). The game
is 100% static files — no build step, no network requests, no CDN, no external
images or fonts. All art is inline SVG/CSS; all sound is synthesised WebAudio.

1. **Build stalls** in the 6 empty plots (5 types, each with its own cost,
   price, serve time and demand): Es Teh Manis $80, Gorengan $140,
   Bakso Cart $220, Sate Grill $280, Nasi Goreng Wok $380.
2. **Press Run Day** (or Space). Customers walk in, queue, pay, and leave
   coins. Each day is 60 ticks (~30s at 1×, faster at 2×/4×).
3. **Set prices** per stall (+/−): higher prices earn more per plate but
   fewer customers come; low prices fill the queues.
4. **Upgrade stalls** (Lv 1→3; Lv 3 is automated) and **hire staff**:
   Cook (faster service), Cashier (+queue seats, tips), Cleaner (rating +
   passes health inspections), Promoter (+15% traffic).
5. **Buy upgrades**: Delivery App (+25% customers), Self-Service Kiosk
   (25% faster service).
6. **Survive 9 random daily events**: Heavy Rain, Food Festival, Food Critic
   Visit, Ingredient Price Spike, Power Outage, Viral Video, Health
   Inspection, Quiet Monday, Sunny Day. Each changes traffic, costs,
   service speed or rating — and is logged in Street News.
7. **Win** by building the **Legendary Food Court** ($2,500 — needs 4 stalls
   and 4.0★). **Lose** if cash drops below $0 (bankrupt). Goals are tracked
   live: $1,000 total profit, 4 stalls, the landmark.
8. Every day ends with a **Profit Report** (revenue, tips, ingredients,
   wages, rent, net profit) and a running **Ledger** of the last 7 days.
9. **Save / Load** uses localStorage (autosaves every day); buttons are in
   the top bar. Keys: `Space` run/pause, `N` next day, `M` mute, `H` help.

## How the bounty requirements are covered

| Bounty requirement | Where it is |
|---|---|
| Title screen | Overlay on load (`?shot=start`) |
| Plot with buildable slots | 6 plots in the street, click to select |
| ≥3 building types with costs | 5 stall types with costs in Build panel |
| Money and day counter | Top strip: Cash, Day, Total profit |
| Customer or staff view | Walking customers in the lane + Staff panel |
| Profit screen | End-of-day Profit Report (`?shot=profit`) |
| Playable offline, no network | Static files only; verified: no external refs |
| Original art/sound, no AI images | Inline SVG icons + CSS, WebAudio bleeps |
| Fun & depth | Prices × demand × upgrades × events compound |
| Source split by job (judge criterion 5) | `src/config.js`, `random.js`, `world.js`, `render.js`, `input.js`, `audio.js`, `shots.js`, `main.js` |

## Files

```
main.ts                  submission program (kit's, header updated)
serve.ts                 local static server (kit's)
vendor/makefun-game.ts   kit library, UNCHANGED (gate compares byte-for-byte)
LICENSE                  MIT (kit's)
shots.json               the 4 screenshot scenes
RULES.txt                bounty rules (kit's, for reference)
game/index.html          page + all CSS (15 KB)
game/src/config.js       tuning: prices, wages, events, goals, palette
game/src/random.js       seeded RNG (mulberry32) for repeatable shots
game/src/world.js        state + day simulation + save/load
game/src/render.js       DOM rendering, SVG icons, overlays
game/src/input.js        keyboard shortcuts
game/src/audio.js        WebAudio sound effects, mute
game/src/shots.js        deterministic staging for ?shot=start|play|build|profit
screenshots/            4 real renders (1280×860 JPEG, each ≤256 KiB)
  1-start.jpg            title screen over a lively street (cover)
  2-play.jpg             busy mid-day: stalls, queues, customers
  3-build.jpg            plot 4 selected, build menu with costs
  4-profit.jpg           Day 1 profit report
```

## Re-taking the screenshots

```sh
node serve.ts
# in another terminal, one per shot (needs Playwright Chromium):
npx playwright screenshot --browser chromium --viewport-size=1280,860 \
  --wait-for-timeout=3500 "http://localhost:8080/?shot=start&seed=1" screenshots/1-start.jpg
# repeat with play / build / profit for 2-play.jpg, 3-build.jpg, 4-profit.jpg
```

## Verify the submission package locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out bun main.ts   # or: node main.ts
# exit 0 + out/dossier.json (≈740 KB, cap 1.5 MB) means the gate caps pass
```

Verified 3 Dec 2026: dossier builds with both `bun` and `node`, exit 0;
all 8 source files appear in the dossier; index.html 15 KB (cap 1 MB);
screenshots 93–150 KB each (cap 256 KiB); game total 84 KB (cap 48 MB).

## How to submit (owner does this — needs the make.fun account)

1. Push this folder to a **public GitHub repo** with an MIT `LICENSE`
   (already included) at the repo root, `main.ts` at the root.
2. On make.fun, open the bounty and pay the **$0.25 entry fee** from the
   connected Solana wallet.
3. Submit the repo URL **plus the full AI session transcript** that built
   it (the transcript gate checks the session started after the bounty
   opened, 2026-12-03 04:00 UTC, and that the code matches the transcript).
4. Wait for the checks to pass; blind rounds publish ranks after each
   round cutoff. The final is Fri 4 Dec 12:00 WITA — a better entry can
   replace the current one before the deadline.

## Tested

- Node simulation: 12-day playthrough (buy → hire → price raise → upgrade),
  win path (landmark) and lose path (bankrupt) all verified, no errors.
- Real Chromium end-to-end: title → Play → build 2 stalls → hire cook →
  4× day → 21 customers, +$12.40 profit, profit report → Day 2 → Save →
  reload → Continue restores Day 2 / $162.40. Zero JS console errors.
- Balance: starting cash $450; a 2-stall Day 1 nets about +$25; ~$25–40/day
  profit with 3 stalls; rating climbs toward 4★ with good service.

## What could still be polished (if time before the deadline)

- More customer variety (families/groups, VIPs) and stall animations.
- A "marketing campaign" spend-money-for-traffic action for deeper decisions.
- Daily challenge text in the profit report ("tomorrow: festival expected").
- Mobile layout (bounty is desktop-judged, so desktop was prioritised).

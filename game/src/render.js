// Renders the game state into the DOM: the street plot with buildable slots,
// the walking customers, the build / staff / upgrade panels, the ledger and the
// goal bars, plus the title, help, day-summary, win and lose screens.
import {
  GLOBAL_UPGRADES,
  GOALS,
  LANDMARK,
  MAX_STALL_LEVEL,
  STALL_TYPES,
  STAFF_TYPES,
  upgradeCost,
} from './config.js';
import {
  PHASE_DAY_OVER,
  PHASE_LOST,
  PHASE_TITLE,
  PHASE_WON,
  demandFor,
  goalProgress,
  landmarkReady,
  openStalls,
  seatsFor,
  stallType,
  totalWages,
  trafficMultiplier,
} from './world.js';

export const ICONS = {
  teh: '<svg viewBox="0 0 24 24"><path d="M6 3h9l-1 18H7z" fill="#f2a541"/><path d="M7 8h7l-.5 10h-6z" fill="#b33a2b"/><path d="M14 2l3 6" stroke="#3a2418" stroke-width="1.6" stroke-linecap="round"/></svg>',
  gorengan:
    '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="18" rx="9" ry="2.5" fill="#fff6e5"/><circle cx="8" cy="13" r="3.4" fill="#e8722a"/><circle cx="15" cy="11" r="3.4" fill="#f2a541"/><circle cx="12" cy="15" r="3" fill="#d96a1e"/></svg>',
  bakso:
    '<svg viewBox="0 0 24 24"><path d="M3 11h18c0 5-4 8-9 8s-9-3-9-8z" fill="#b33a2b"/><circle cx="8.5" cy="9" r="2.4" fill="#f2c94c"/><circle cx="13" cy="8" r="2.4" fill="#f2c94c"/><circle cx="16.5" cy="10" r="2" fill="#f2c94c"/><path d="M9 4c1-1.4 3-1.4 4 0" stroke="#8a6f5c" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
  sate: '<svg viewBox="0 0 24 24"><path d="M5 19L17 5M7 21l12-14" stroke="#8a6f5c" stroke-width="1.6" stroke-linecap="round"/><rect x="9" y="9" width="4" height="4" rx="1" fill="#b33a2b" transform="rotate(45 11 11)"/><rect x="13" y="13" width="4" height="4" rx="1" fill="#e8722a" transform="rotate(45 15 15)"/></svg>',
  nasgor:
    '<svg viewBox="0 0 24 24"><path d="M3 12h18c0 4.5-4 8-9 8s-9-3.5-9-8z" fill="#2a7f6f"/><path d="M8 9c1-1.5 3-1.5 4 0M14 8c1-1.2 2.4-1.2 3.2 0" stroke="#8a6f5c" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="9" cy="13" r="1.4" fill="#f2c94c"/><circle cx="14" cy="14" r="1.4" fill="#fff6e5"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#f2c94c"/><circle cx="12" cy="12" r="5.5" fill="#e8a91c"/><text x="12" y="15.5" text-anchor="middle" font-size="9" font-weight="bold" fill="#7a4a21">$</text></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" fill="#f2a541"/></svg>',
  person:
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" fill="COLOR"/><path d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5z" fill="COLOR"/></svg>',
};

export function fmtMoney(n) {
  const v = Math.round(n * 100) / 100;
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
}

export function starString(rating) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  let s = '★'.repeat(full);
  if (half) s += '½';
  s += '☆'.repeat(5 - full - (half ? 1 : 0));
  return s;
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Build the renderer for a world. `h` holds every click handler. */
export function createRenderer(world, h) {
  const $ = (id) => document.getElementById(id);
  const els = {
    day: $('stat-day'),
    money: $('stat-money'),
    profit: $('stat-profit'),
    rating: $('stat-rating'),
    customers: $('stat-customers'),
    banner: $('event-banner'),
    slots: $('slots'),
    lane: $('lane'),
    floats: $('floats'),
    run: $('btn-run'),
    speed: $('btn-speed'),
    next: $('btn-next'),
    dayLabel: $('day-label'),
    dayBar: $('day-bar'),
    goals: $('goals'),
    buildList: $('build-list'),
    slotHint: $('slot-hint'),
    staffList: $('staff-list'),
    upgradeList: $('upgrade-list'),
    landmarkBox: $('landmark-box'),
    logList: $('log-list'),
    ledgerBody: $('ledger-body'),
    bestDay: $('stat-best'),
    served: $('stat-served'),
    overlay: $('overlay'),
    sound: $('btn-sound'),
  };
  let lastVersion = -1;
  let lastPhase = null;
  let helpOpen = false;
  const pool = [];
  for (let i = 0; i < 18; i += 1) {
    const d = document.createElement('div');
    d.className = 'customer';
    d.innerHTML = ICONS.person;
    els.lane.appendChild(d);
    pool.push(d);
  }

  function renderHeader() {
    els.day.textContent = `Day ${world.day}`;
    els.money.textContent = fmtMoney(world.money);
    els.money.classList.toggle('negative', world.money < 100);
    els.profit.textContent = `${world.totalProfit >= 0 ? '+' : ''}${fmtMoney(world.totalProfit)} profit`;
    els.rating.textContent = `${starString(world.rating)} ${world.rating.toFixed(1)}`;
    els.customers.textContent = `${world.totalCustomers} served`;
    els.bestDay.textContent = fmtMoney(world.bestDay);
    els.served.textContent = `${world.totalCustomers} served · ${world.totalLost} walked away`;
  }

  function renderGoals() {
    els.goals.innerHTML = goalProgress(world)
      .map(
        (g) => `<div class="goal ${g.done ? 'done' : ''}">
          <span class="goal-name">${g.done ? '✓ ' : ''}${esc(g.name)}</span>
          <span class="goal-bar"><span style="width:${Math.min(100, (g.value / g.target) * 100)}%"></span></span>
          <span class="goal-label">${esc(g.label)}</span>
        </div>`,
      )
      .join('');
  }

  function renderBanner() {
    if (!world.event) {
      els.banner.className = 'banner';
      els.banner.textContent = 'Open your first stall, then press Run Day (Space).';
      return;
    }
    const e = world.event;
    els.banner.className = `banner ${e.kind}`;
    els.banner.innerHTML = `<b>Day ${world.day} — ${esc(e.name)}:</b> ${esc(e.text)}`;
  }

  function stallCard(stall, slot) {
    const type = stallType(stall.type);
    const up = stall.level < MAX_STALL_LEVEL ? upgradeCost(type, stall.level) : null;
    const seats = seatsFor(world, stall);
    const queueDots = Array.from({ length: seats }, (_, i) =>
      i < stall.queue.length ? '<span class="dot full"></span>' : '<span class="dot"></span>',
    ).join('');
    const serving = stall.serving
      ? `<div class="serving">Serving… ${Math.max(0, Math.ceil(stall.serveLeft))}s</div>`
      : '<div class="serving idle">Ready</div>';
    return `<div class="stall" style="--stall:${type.color}">
      <div class="stall-icon">${ICONS[type.icon]}</div>
      <div class="stall-name">${esc(type.name)} <span class="lvl">Lv ${stall.level}/${MAX_STALL_LEVEL}</span></div>
      <div class="stall-price">
        <button data-action="price-down" data-slot="${slot}" aria-label="Lower price">−</button>
        <b>${fmtMoney(stall.price)}</b>
        <button data-action="price-up" data-slot="${slot}" aria-label="Raise price">+</button>
        <span class="demand">demand ${demandFor(stall).toFixed(2)}×</span>
      </div>
      <div class="queue">Queue ${stall.queue.length}/${seats} ${queueDots}</div>
      ${serving}
      <div class="stall-today">Today: ${stall.soldToday} sold · ${fmtMoney(stall.revenueToday)}</div>
      <div class="stall-btns">
        ${up !== null ? `<button class="btn small" data-action="upgrade" data-slot="${slot}">Upgrade ${fmtMoney(up)}</button>` : '<span class="maxed">MAX LEVEL · automated</span>'}
        <button class="btn small ghost" data-action="sell" data-slot="${slot}">Sell</button>
      </div>
    </div>`;
  }

  function renderSlots() {
    els.slots.innerHTML = world.stalls
      .map((stall, slot) =>
        stall
          ? `<div class="slot filled ${world.selectedSlot === slot ? 'selected' : ''}" data-action="select-slot" data-slot="${slot}">${stallCard(stall, slot)}</div>`
          : `<button class="slot empty ${world.selectedSlot === slot ? 'selected' : ''}" data-action="select-slot" data-slot="${slot}">
              <span class="plus">+</span><span>Empty plot ${slot + 1}</span><span class="hint">Pick a stall below to build</span>
            </button>`,
      )
      .join('');
  }

  function renderCustomers() {
    pool.forEach((d, i) => {
      const c = world.customers[i];
      if (!c) {
        d.style.display = 'none';
        return;
      }
      d.style.display = 'block';
      d.style.transform = `translateX(${c.x}px)`;
      if (d._color !== c.color) {
        d._color = c.color;
        d.innerHTML = ICONS.person.replaceAll('COLOR', c.color);
      }
      d.classList.toggle('queueing', c.state === 'queue');
      d.classList.toggle('leaving', c.state === 'leaving');
    });
    for (const f of world.floats) {
      if (f.el) continue;
      const span = document.createElement('span');
      span.className = `float ${f.kind}`;
      span.textContent = f.text;
      span.style.left = `${Math.min(1150, Math.max(10, f.x))}px`;
      els.floats.appendChild(span);
      f.el = span;
      setTimeout(() => span.remove(), 950);
    }
  }

  function renderPanels() {
    els.slotHint.textContent = `Building into plot ${world.selectedSlot + 1} — click a plot to change it.`;
    els.buildList.innerHTML = STALL_TYPES.map((t) => {
      const owned = openStalls(world).some((s) => s.type === t.id);
      return `<div class="build-item ${world.selectedBuild === t.id ? 'selected' : ''}">
        <button class="build-main" data-action="pick-build" data-type="${t.id}">
          <span class="build-icon" style="--stall:${t.color}">${ICONS[t.icon]}</span>
          <span class="build-text"><b>${esc(t.name)}</b><i>${esc(t.tagline)}</i>
          <span class="build-stats">${fmtMoney(t.price)}/plate · ${t.serviceTicks * 0.5}s serve · demand ${t.demand}×</span></span>
        </button>
        <button class="btn build-btn" data-action="build" data-type="${t.id}" ${world.money < t.buildCost ? 'disabled' : ''}>Build ${fmtMoney(t.buildCost)}</button>
        ${owned ? '<span class="owned">owned</span>' : ''}
      </div>`;
    }).join('');
    els.staffList.innerHTML = STAFF_TYPES.map((t) => {
      const n = world.staff[t.id];
      return `<div class="staff-row">
        <span class="staff-text"><b>${esc(t.name)}</b> <i>${esc(t.blurb)}</i></span>
        <span class="staff-ctrl">
          <button class="btn small" data-action="fire" data-type="${t.id}" ${n === 0 ? 'disabled' : ''}>−</button>
          <b>${n}</b>
          <button class="btn small" data-action="hire" data-type="${t.id}" ${n >= t.max ? 'disabled' : ''}>+</button>
          <span class="wage">${fmtMoney(t.wage)}/day</span>
        </span>
      </div>`;
    }).join('');
    const wages = totalWages(world);
    els.staffList.insertAdjacentHTML(
      'beforeend',
      `<div class="wages">Staff wages today: <b>${fmtMoney(wages)}</b> · Rent: <b>${fmtMoney(20)}</b> · Traffic: <b>${trafficMultiplier(world).toFixed(2)}×</b></div>`,
    );
    els.upgradeList.innerHTML = GLOBAL_UPGRADES.map((u) =>
      world.upgrades[u.id]
        ? `<div class="up-row owned-row">✓ ${esc(u.name)} — owned</div>`
        : `<div class="up-row"><span><b>${esc(u.name)}</b> <i>${esc(u.blurb)}</i></span>
           <button class="btn small" data-action="upgrade-buy" data-type="${u.id}" ${world.money < u.cost ? 'disabled' : ''}>${fmtMoney(u.cost)}</button></div>`,
    ).join('');
    const ready = landmarkReady(world);
    els.landmarkBox.innerHTML = world.upgrades.landmark
      ? '<div class="landmark built">🏆 LEGENDARY FOOD COURT — BUILT!</div>'
      : `<div class="landmark ${ready ? 'ready' : ''}">
          <b>🏆 ${esc(LANDMARK.name)}</b><i>${esc(LANDMARK.blurb)}</i>
          <button class="btn gold" data-action="landmark" ${!ready || world.money < LANDMARK.cost ? 'disabled' : ''}>Build ${fmtMoney(LANDMARK.cost)}</button>
        </div>`;
    els.logList.innerHTML = world.eventLog
      .slice(0, 12)
      .map((e) => `<div class="log-line ${e.kind}"><b>Day ${e.day}</b> ${esc(e.text)}</div>`)
      .join('');
  }

  function renderLedger() {
    els.ledgerBody.innerHTML =
      world.ledger.length === 0
        ? '<tr><td colspan="5">No days finished yet — run your first day!</td></tr>'
        : world.ledger
            .map(
              (r) => `<tr><td>Day ${r.day}</td><td>${fmtMoney(r.revenue)}</td><td>${fmtMoney(r.costs)}</td>
                <td class="${r.profit >= 0 ? 'pos' : 'neg'}">${r.profit >= 0 ? '+' : ''}${fmtMoney(r.profit)}</td>
                <td>${r.served} served · ${r.lost} left</td></tr>`,
            )
            .join('');
  }

  function renderControls() {
    const playing = world.phase === 'playing';
    els.run.textContent = world.running ? '⏸ Pause (Space)' : world.tick > 0 ? '▶ Resume Day (Space)' : '▶ Run Day (Space)';
    els.run.disabled = !playing;
    els.speed.textContent = `${world.speed}× speed`;
    els.speed.disabled = !playing;
    els.next.disabled = world.phase !== 'dayover';
    els.next.textContent = world.phase === 'dayover' ? `▶ Start Day ${world.day + 1} (N)` : 'Next Day (N)';
    const pct = Math.min(100, (world.tick / 60) * 100);
    els.dayBar.style.width = `${pct}%`;
    els.dayLabel.textContent = world.phase === 'dayover' ? `Day ${world.day} finished` : `Day ${world.day} — ${world.tick}/60 · ${world.customers.length} customers here`;
  }

  function overlayHtml() {
    if (helpOpen) {
      return `<div class="panel howto">
        <h2>How to Play</h2>
        <ol>
          <li><b>Build stalls</b> in the empty plots — at least three types with different prices and speeds.</li>
          <li><b>Press Run Day</b> (Space). Customers walk in, queue, pay, and leave coins.</li>
          <li><b>Raise prices</b> when queues are long, lower them when customers walk away.</li>
          <li><b>Hire staff</b>: cooks serve faster, cashiers add seats and tips, cleaners protect your rating, promoters bring crowds.</li>
          <li><b>Watch events</b>: rain, festivals, critics and inspections change every day.</li>
          <li><b>Win</b> by building the Legendary Food Court ($2,500, needs 4 stalls + 4.0★). <b>Lose</b> if your money drops below $0.</li>
        </ol>
        <p class="keys">Keys: <b>Space</b> run/pause · <b>N</b> next day · <b>M</b> mute · <b>H</b> help</p>
        <button class="btn big" data-action="close-help">Got it!</button>
      </div>`;
    }
    if (world.phase === PHASE_TITLE) {
      return `<div class="panel title">
        <div class="title-kicker">MAKE.FUN TYCOON BOUNTY</div>
        <h1>Nusantara<br>Street Food Tycoon</h1>
        <p class="subtitle">Turn one empty street plot into the most legendary food court in the archipelago — one plate of bakso at a time.</p>
        <div class="title-stats"><span>🍜 5 stall types</span><span>👨‍🍳 4 staff jobs</span><span>🎲 9 daily events</span><span>🏆 3 goals to win</span></div>
        <button class="btn big gold" data-action="play">▶ Start Day 1</button>
        <button class="btn big" data-action="continue">Continue saved game</button>
        <button class="btn big ghost" data-action="help">How to Play</button>
        <p class="fine">Offline · keyboard + mouse · no downloads · your save stays in this browser</p>
      </div>`;
    }
    if (world.phase === PHASE_DAY_OVER && world.lastSummary) {
      const s = world.lastSummary;
      return `<div class="panel profit">
        <h2>📈 Day ${s.day} Profit Report</h2>
        <p class="event-line">Event: <b>${esc(s.event)}</b></p>
        <table class="summary">
          <tr><td>Revenue (${s.served} customers)</td><td class="pos">+${fmtMoney(s.revenue)}</td></tr>
          <tr><td>Tips</td><td class="pos">+${fmtMoney(s.tips)}</td></tr>
          <tr><td>Ingredients</td><td class="neg">−${fmtMoney(s.ingredientCost)}</td></tr>
          <tr><td>Staff wages</td><td class="neg">−${fmtMoney(s.wages)}</td></tr>
          <tr><td>Street rent</td><td class="neg">−${fmtMoney(s.rent)}</td></tr>
          <tr><td><b>Net profit</b></td><td class="${s.profit >= 0 ? 'pos' : 'neg'}"><b>${s.profit >= 0 ? '+' : ''}${fmtMoney(s.profit)}</b></td></tr>
        </table>
        <p>Cash now: <b>${fmtMoney(world.money)}</b> · Rating: <b>${starString(world.rating)} ${world.rating.toFixed(1)}</b> · ${s.lost} customers walked away</p>
        <button class="btn big gold" data-action="next">▶ Start Day ${world.day + 1}</button>
        <button class="btn big ghost" data-action="save">💾 Save game</button>
      </div>`;
    }
    if (world.phase === PHASE_WON) {
      return `<div class="panel win">
        <h2>🏆 LEGENDARY!</h2>
        <p>Your street food court is famous across the archipelago. Food critics, festivals and hungry crowds — you built it all from one empty plot.</p>
        <p>Finished on <b>Day ${world.day}</b> with <b>${fmtMoney(world.totalProfit)}</b> total profit and <b>${world.totalCustomers}</b> happy customers.</p>
        <button class="btn big gold" data-action="restart">↻ Play again</button>
      </div>`;
    }
    if (world.phase === PHASE_LOST) {
      return `<div class="panel lose">
        <h2>💸 Bankrupt!</h2>
        <p>The money ran out on Day ${world.day}. The stalls go dark — but every great tycoon has a comeback story.</p>
        <p>Total profit was ${fmtMoney(world.totalProfit)} across ${world.totalCustomers} customers served.</p>
        <button class="btn big gold" data-action="restart">↻ Try again</button>
      </div>`;
    }
    return '';
  }

  function renderOverlay() {
    const html = overlayHtml();
    if (html) {
      els.overlay.innerHTML = html;
      els.overlay.classList.remove('hidden');
    } else {
      els.overlay.classList.add('hidden');
      els.overlay.innerHTML = '';
    }
  }

  return {
    setHelp(open) {
      helpOpen = open;
      renderOverlay();
    },
    render() {
      renderHeader();
      renderGoals();
      renderBanner();
      renderSlots();
      renderCustomers();
      renderControls();
      renderLedger();
      if (world.version !== lastVersion || world.phase !== lastPhase) {
        renderPanels();
        lastVersion = world.version;
        lastPhase = world.phase;
      }
      renderOverlay();
    },
  };
}

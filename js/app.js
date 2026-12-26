const S = { catalog: [], settings: null, me: null, busy: false, news: { announcements: [], events: [] } };
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const itemById = (id) => { for (const c of S.catalog) { const i = c.items.find((x) => x.id === id); if (i) return i; } return null; };
const rarityOrder = ["common", "rare", "epic", "legendary", "mythic"];

/* ---------- sound ---------- */
let actx = null;
const muted = () => lsGet("sf_mute") === "1";
function tick(freq = 1100, dur = 0.03) {
  if (muted()) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = "square"; o.frequency.value = freq; g.gain.value = 0.04;
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch (e) {}
}
function tone(f0, f1, dur, type = "sine", vol = 0.06, delay = 0) {
  if (muted()) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch (e) {}
}
const winSound = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.35, "triangle", 0.07, i * 0.09)); tone(130, 260, 0.6, "sawtooth", 0.03, 0); };
const loseSound = () => { tone(380, 70, 0.7, "sawtooth", 0.06); tone(190, 45, 0.9, "square", 0.04, 0.1); };
const chime = (r) => { const base = { common: 520, rare: 620, epic: 740, legendary: 880, mythic: 1040 }[r] || 600; [0, 1, 2].forEach((i) => setTimeout(() => tick(base * (1 + i * 0.25), 0.12), i * 110)); };

/* ---------- header ---------- */
function header() {
  const me = S.me, ready = me && Date.now() >= me.nextDailyAt;
  $("#nav").innerHTML = `
    <a href="#/" data-r="home">Crates</a>
    <a href="#/daily" data-r="daily">Daily${ready ? ' <i class="dot"></i>' : ""}</a>
    <a href="#/inventory" data-r="inventory">Inventory${me ? ` <span class="cnt">${me.inventory.length}</span>` : ""}</a>
    <a href="#/trade" data-r="trade">Trade</a>
    <a href="#/upgrade" data-r="upgrade">Upgrade</a>
    <a href="#/vip" data-r="vip">VIP</a>
    <a href="#/referral" data-r="referral">Referral</a>
    <a href="#/shop" data-r="shop">Get Shards</a>${me ? '<a href="#/" class="navout" data-act="logout">Log out</a>' : ""}`;
  $("#acct").innerHTML = me
    ? `<span class="bal" id="bal">${shards(me.balance)}</span><span class="who"><span class="uname">${esc(me.username)}</span>${me.vipUntil > Date.now() ? '<span class="vipbadge">VIP</span>' : ""}</span><button class="ghost sm" data-act="logout">Log out</button>`
    : `<a class="btn sm" href="#/login">Log in</a>`;
  const cur = (location.hash.slice(2).split("/")[0]) || "home";
  $$("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === (cur === "case" ? "home" : cur)));
}

/* ---------- pages ---------- */
const view = () => $("#view");
const needLogin = () => `<div class="panel center"><h2>Log in to play</h2><p class="muted">Create a free account and start with Shards on the house.</p><a class="btn" href="#/login">Log in or sign up</a></div>`;

const eventCard = (e) => {
  const now = Date.now(), live = e.start <= now && now <= e.end, done = S.me?.claims?.[e.id];
  const when = live ? `Ends ${new Date(e.end).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : `Starts ${new Date(e.start).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  const act = e.reward && live ? (done ? '<span class="st approved">Claimed</span>' : S.me ? `<button class="btn sm" data-act="claim" data-id="${esc(e.id)}">Claim ${fmt(e.reward)} Shards</button>` : '<a class="btn sm" href="#/login">Log in to claim</a>') : "";
  return `<div class="panel annc ev ${live ? "live" : ""}"><div class="muted"><span class="badge ${live ? "on" : ""}">${live ? "LIVE" : "UPCOMING"}</span> ${when}</div><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>${e.reward ? `<div class="muted">Reward: ${shards(e.reward)}</div>` : ""}<div style="margin-top:10px">${act}</div></div>`;
};
const newsHTML = () => {
  const a = S.news?.announcements || [], ev = S.news?.events || [];
  return (a.length ? `<h2 class="sec">Announcements</h2><div class="grid ann">${a.map((x) => `<div class="panel annc ${x.pinned ? "pin" : ""}"><div class="muted">${ago(x.date)}${x.pinned ? " · pinned" : ""}</div><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></div>`).join("")}</div>` : "")
    + (ev.length ? `<h2 class="sec">Events</h2><div class="grid ann">${ev.map(eventCard).join("")}</div>` : "");
};

const caseCard = (c) => `<a class="case" href="#/case/${c.id}" style="--ac:${c.accent}">
  <div class="crate-art">${crateSVG(c.accent)}</div><div class="cname">${esc(c.name)}</div>
  <div class="cprice">${c.real ? `<span class="real">${esc(c.real)}</span>` : shards(c.price)}</div><div class="hint">${c.items.length} skins${c.real ? " · premium" : ""}</div></a>`;

function home() {
  const reg = S.catalog.filter((c) => !c.daily && !c.real), prem = S.catalog.filter((c) => c.real);
  const ready = S.me && Date.now() >= S.me.nextDailyAt;
  view().innerHTML = `
  <section class="hero">
    <div><span class="eyebrow">Virtual skins · free to start</span>
    <h1>Forge your arsenal.</h1>
    <p>Open crates, pull rare skins, sell them instantly for Shards or keep them in your vault. A free Daily Crate every 24 hours.</p>
    <div class="row"><a class="btn" href="#/daily">${ready ? "Claim Daily Crate" : "Daily Crate"}</a>
    ${S.me ? "" : '<a class="btn alt" href="#/login">Create free account</a>'}</div></div>
    <div class="hero-art"><img src="/banner.svg" alt="SkinForge" class="hero-img"></div>
  </section>
  <div id="lb"></div>
  ${newsHTML()}
  ${[["Starter crates", (c) => c.price <= 300], ["Mid crates", (c) => c.price > 300 && c.price <= 2000], ["High roller crates", (c) => c.price > 2000]].map(([t, f]) => `<h2 class="sec">${t}</h2><div class="grid cases">${reg.filter(f).map(caseCard).join("")}</div>`).join("")}
  <h2 class="sec">Premium crates</h2>
  <p class="muted" style="margin:-8px 0 16px">Better odds of rare skins. Paid with real money, checked and delivered by the admin.</p>
  <div class="grid cases">${prem.map(caseCard).join("")}</div>`;
  loadLb();
}

async function loadLb() {
  let r; try { r = await api("/leaderboard"); } catch (e) { return; }
  const el = $("#lb"); if (!el) return;
  const medal = ["gold", "silver", "bronze"];
  el.innerHTML = `<h2 class="sec">Leaderboard</h2><div class="lb"><div class="lbhead"><span>Weekly prizes for the 3 richest players: <b>\u20ac${r.prizes[0]}</b> / <b>\u20ac${r.prizes[1]}</b> / <b>\u20ac${r.prizes[2]}</b></span><span class="muted">Minimum ${fmt(r.min)} Shards to qualify</span></div>${r.top.length ? r.top.map((x, i) => `<div class="lbrow ${i < 3 ? medal[i] : ""}"><span class="rk">${i + 1}</span><span class="nm">${esc(x.username)}${x.vip ? ' <i class="vipbadge">VIP</i>' : ""}</span><span class="bal">${shards(x.balance)}</span></div>`).join("") : '<p class="muted" style="padding:14px">No players yet. Be the first.</p>'}</div>`;
}

function crateSVG(color) {
  return `<svg viewBox="0 0 120 100" aria-hidden="true"><path d="M60 8 108 30v44L60 94 12 74V30z" fill="#171c2a" stroke="${color}" stroke-width="3"/><path d="M60 8 108 30 60 52 12 30z" fill="${color}" opacity=".9"/><path d="M60 52v42L12 74V30z" fill="#0e121c"/><path d="M60 52v42l48-20V30z" fill="#1b2133"/><path d="M60 52 36 41M60 52l24-11" stroke="#0b0d12" stroke-width="2" opacity=".5"/><rect x="52" y="58" width="16" height="12" rx="2" fill="${color}"/></svg>`;
}

function casePage(id) {
  const c = S.catalog.find((x) => x.id === id && !x.daily);
  if (!c) { view().innerHTML = '<div class="panel center"><h2>Crate not found</h2><a class="btn" href="#/">Back</a></div>'; return; }
  const items = [...c.items].sort((a, b) => rarityOrder.indexOf(b.rarity) - rarityOrder.indexOf(a.rarity));
  const owned = (S.me?.crates || []).filter((x) => x.caseId === c.id);
  const openBtn = c.real
    ? `<button class="btn lg" data-act="open-owned" data-id="${c.id}" ${owned.length ? "" : "disabled"}>Open crate (${owned.length} owned)</button><button class="btn alt" data-act="buy-crate" data-id="${c.id}">Buy for ${esc(c.real)}</button>`
    : `<button class="btn lg" data-act="open" data-id="${c.id}">Open for ${shards(c.price)}</button>`;
  view().innerHTML = `
  <a class="back" href="#/">← All crates</a>
  <div class="panel casehead" style="--ac:${c.accent}"><div><h1>${esc(c.name)}</h1><p class="muted">Every open is random. Odds are listed below.</p></div>
  <div class="openbox">${reelHTML()}<div class="row center">
    ${openBtn}
    <label class="chk"><input type="checkbox" id="quick" ${lsGet("sf_quick") === "1" ? "checked" : ""}> Quick open</label>
    <label class="chk"><input type="checkbox" id="mute" ${muted() ? "checked" : ""}> Mute</label></div></div></div>
  <h2 class="sec">What's inside</h2>
  <div class="grid items">${items.map((i) => itemCard(i, `<div class="imeta"><span class="rn">${RARITY[i.rarity].name}</span><span>${i.chance}%</span></div><div class="ival">${shards(i.value)}</div>`)).join("")}</div>`;
  idleReel(c);
}

function reelHTML() { return `<div class="reel"><div class="track" id="track"></div><div class="marker"></div></div>`; }
function pickWeighted(c) {
  const w = { common: 79.92, rare: 15.98, epic: 3.2, legendary: 0.64, mythic: 0.26 };
  let n = Math.random() * 100, r = "common";
  for (const k of rarityOrder) { if (n < w[k]) { r = k; break; } n -= w[k]; }
  const pool = c.items.filter((i) => i.rarity === r);
  return pool[Math.floor(Math.random() * pool.length)];
}
const reelCard = (i) => `<div class="rcard r-${i.rarity}" style="--rc:${RARITY[i.rarity].color}">${skinSVG(i)}<div class="rn2">${esc(i.name.split(" | ")[1] || i.name)}</div></div>`;
function idleReel(c) {
  const t = $("#track"); if (!t) return;
  t.style.transition = "none"; t.style.transform = "translateX(0)";
  t.innerHTML = Array.from({ length: 24 }, () => reelCard(pickWeighted(c))).join("");
}

async function runOpen(c, endpoint, body) {
  if (S.busy) return;
  if (!S.me) { location.hash = "#/login"; return; }
  S.busy = true;
  let res;
  try { res = await api(endpoint, { method: "POST", body }); }
  catch (e) { S.busy = false; toast(e.message, true); if (e.data?.nextDailyAt) { S.me.nextDailyAt = e.data.nextDailyAt; header(); } return; }
  const quick = lsGet("sf_quick") === "1";
  const WIN = 44, N = 56, track = $("#track"), reel = $(".reel");
  const strip = Array.from({ length: N }, (_, i) => (i === WIN ? res.item : pickWeighted(c)));
  track.style.transition = "none"; track.style.transform = "translateX(0)";
  track.innerHTML = strip.map(reelCard).join("");
  void track.offsetWidth;
  const step = track.children[1].offsetLeft - track.children[0].offsetLeft;
  const jitter = (Math.random() - 0.5) * step * 0.6;
  const target = WIN * step + step / 2 - reel.clientWidth / 2 + jitter;
  const dur = quick ? 1.3 : 6.2;
  let lastIdx = -1, raf;
  const loop = () => {
    const x = -new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
    const idx = Math.floor((x + reel.clientWidth / 2) / step);
    if (idx !== lastIdx) { lastIdx = idx; tick(); }
    raf = requestAnimationFrame(loop);
  };
  track.style.transition = `transform ${dur}s cubic-bezier(.08,.62,.12,1)`;
  track.style.transform = `translateX(${-target}px)`;
  loop();
  await new Promise((r) => { const done = () => { track.removeEventListener("transitionend", done); r(); }; track.addEventListener("transitionend", done); setTimeout(done, dur * 1000 + 400); });
  cancelAnimationFrame(raf);
  S.me.balance = res.balance; S.me.inventory.push(res.entry);
  if (body && body.uid) S.me.crates = (S.me.crates || []).filter((x) => x.uid !== body.uid);
  if (res.nextDailyAt) S.me.nextDailyAt = res.nextDailyAt;
  header();
  if (res.nextDailyAt) countdown();
  reveal(res.item, res.entry);
  if (c.real) { const bt = $("[data-act=open-owned]"); if (bt) { const n = S.me.crates.filter((x) => x.caseId === c.id).length; bt.textContent = `Open crate (${n} owned)`; bt.disabled = !n; } }
  S.busy = false;
}

function reveal(item, entry) {
  chime(item.rarity);
  const hi = item.rarity === "legendary" || item.rarity === "mythic";
  const o = document.createElement("div");
  o.className = "overlay";
  o.innerHTML = `<div class="reveal r-${item.rarity}" style="--rc:${RARITY[item.rarity].color}">
    ${hi ? '<div class="burst">' + Array.from({ length: 28 }, (_, i) => `<i style="--a:${i * (360 / 28)}deg;--d:${120 + (i % 5) * 40}px"></i>`).join("") + "</div>" : ""}
    <div class="rtag">${RARITY[item.rarity].name}</div>${skinSVG(item)}<h2>${esc(item.name)}</h2>
    <div class="muted">Worth ${shards(item.value)}</div>
    <div class="row center"><button class="btn" data-act="sell-new" data-uid="${esc(entry.uid)}">Sell for ${shards(item.value)}</button><button class="btn alt" data-act="close">Keep</button></div></div>`;
  document.body.appendChild(o);
}

function dailyPage() {
  const c = S.catalog.find((x) => x.daily);
  const ready = S.me && Date.now() >= S.me.nextDailyAt;
  view().innerHTML = `
  <div class="panel casehead" style="--ac:${c.accent}"><div><h1>Daily Crate</h1><p class="muted">One free crate every 24 hours. Come back each day for a new skin.</p>
  <div class="countdown" id="cd"></div></div>
  <div class="openbox">${reelHTML()}<div class="row center">
    <button class="btn lg" data-act="daily" ${S.me && !ready ? "disabled" : ""} id="dbtn">${S.me ? "Claim free crate" : "Log in to claim"}</button>
    <label class="chk"><input type="checkbox" id="quick" ${lsGet("sf_quick") === "1" ? "checked" : ""}> Quick open</label>
    <label class="chk"><input type="checkbox" id="mute" ${muted() ? "checked" : ""}> Mute</label></div></div></div>
  <h2 class="sec">What's inside</h2>
  <div class="grid items">${[...c.items].sort((a, b) => rarityOrder.indexOf(b.rarity) - rarityOrder.indexOf(a.rarity)).map((i) => itemCard(i, `<div class="imeta"><span class="rn">${RARITY[i.rarity].name}</span><span>${i.chance}%</span></div><div class="ival">${shards(i.value)}</div>`)).join("")}</div>`;
  idleReel(c); countdown();
}
let cdTimer;
function countdown() {
  clearInterval(cdTimer);
  const el = $("#cd"); if (!el) return;
  const upd = () => {
    if (!$("#cd")) return clearInterval(cdTimer);
    if (!S.me) { $("#cd").textContent = ""; return; }
    const ms = S.me.nextDailyAt - Date.now();
    if (ms > 0) { const b = $("#dbtn"); if (b) b.disabled = true; }
    if (ms <= 0) { $("#cd").innerHTML = '<span class="ok">Ready to claim!</span>'; const b = $("#dbtn"); if (b) b.disabled = false; return; }
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
    $("#cd").innerHTML = `Next crate in <b>${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}</b>`;
  };
  upd(); cdTimer = setInterval(upd, 1000);
}

let invFilter = "all";
function invPage() {
  if (!S.me) { view().innerHTML = needLogin(); return; }
  const inv = S.me.inventory.map((e) => ({ e, it: itemById(e.id) })).filter((x) => x.it).sort((a, b) => b.e.value - a.e.value);
  const list = inv.filter((x) => invFilter === "all" || x.it.rarity === invFilter);
  const total = inv.reduce((s, x) => s + x.e.value, 0);
  view().innerHTML = `
  <div class="panel row between"><div><h1>Your vault ${S.me.vipUntil > Date.now() ? '<span class="vipbadge big">VIP</span>' : ""}</h1><p class="muted">${inv.length} skins worth ${shards(total)}</p></div>
  <div class="row"><button class="btn alt" data-act="sell-low">Sell all Common &amp; Rare</button></div></div>
  ${(S.me.crates || []).length ? `<div class="panel"><b>Unopened premium crates</b><div class="row" style="margin-top:10px">${S.me.crates.map((x) => `<a class="btn sm" href="#/case/${esc(x.caseId)}">Open ${esc(S.catalog.find((c) => c.id === x.caseId)?.name || "crate")}</a>`).join("")}</div></div>` : ""}
  <div class="filters">${["all", ...rarityOrder].map((r) => `<button class="chip ${invFilter === r ? "on" : ""}" data-act="filter" data-r="${r}">${r === "all" ? "All" : RARITY[r].name}</button>`).join("")}</div>
  ${list.length ? `<div class="grid items">${list.map((x) => itemCard(x.it, `<div class="ival">${shards(x.e.value)}</div><button class="btn sm alt" data-act="sell" data-uid="${esc(x.e.uid)}">Sell</button>`)).join("")}</div>` : '<div class="panel center muted">Nothing here yet. Open a crate!</div>'}`;
}

let shopSel = 0, shopMethod = "paypal";
async function shopPage() {
  const st = S.settings;
  const crate = typeof shopSel === "string" ? S.catalog.find((c) => "c:" + c.id === shopSel) : null;
  const price = crate ? crate.real : st.packs[shopSel]?.price || "";
  view().innerHTML = `
  <div class="panel"><h1>Get Shards</h1><p class="muted">Shards are virtual currency for opening crates. They have no cash value and can't be withdrawn. Buyers must be 18 or older.</p></div>
  <h2 class="sec">1. Choose a pack</h2>
  <div class="grid packs">${st.packs.map((p, i) => `<button class="pack ${shopSel === i ? "on" : ""}" data-act="pack" data-i="${i}"><div class="pa">${shards(p.shards)}</div><div class="pp">${esc(p.price)}</div></button>`).join("")}</div>
  <h3 class="sub">Premium crates</h3>
  <div class="grid packs">${S.catalog.filter((c) => c.real).map((c) => `<button class="pack ${shopSel === "c:" + c.id ? "on" : ""}" data-act="pack-c" data-id="${c.id}"><div class="pa">${esc(c.name)}</div><div class="pp">${esc(c.real)}</div></button>`).join("")}</div>
  <h2 class="sec">2. Pay</h2>
  <div class="panel">
    <div class="filters"><button class="chip ${shopMethod === "paypal" ? "on" : ""}" data-act="method" data-m="paypal">PayPal</button><button class="chip ${shopMethod === "paysafe" ? "on" : ""}" data-act="method" data-m="paysafe">Paysafe</button></div>
    ${shopMethod === "paypal"
      ? (st.paypalLink ? `<p>Send <b>${esc(price)}</b> to the PayPal link below. Write your username <b>${esc(S.me?.username || "your username")}</b> in the payment note.</p><a class="btn" target="_blank" rel="noopener" href="${esc(st.paypalLink)}">Open PayPal</a>` : '<p class="muted">PayPal payments are not set up yet.</p>')
      : (st.paysafeAccount || st.paysafeInfo ? `<p>Send <b>${esc(price)}</b> to this Paysafe account:</p>${st.paysafeAccount ? `<div class="acct"><code>${esc(st.paysafeAccount)}</code><button class="btn sm alt" data-act="copy" data-v="${esc(st.paysafeAccount)}">Copy</button></div>` : ""}${st.paysafeInfo ? `<p class="pre muted">${esc(st.paysafeInfo)}</p>` : ""}` : '<p class="muted">Paysafe payments are not set up yet.</p>')}
  </div>
  <h2 class="sec">3. Confirm your payment</h2>
  <div class="panel">${S.me ? `<p class="muted">After paying, enter your PayPal transaction ID or the note you used. Shards are added once the payment is checked.</p>
    <div class="field"><label for="ref">Payment reference</label><input id="ref" maxlength="120" placeholder="Transaction ID or note"></div>
    <button class="btn" data-act="purchase">I've paid, send request</button>` : needLogin()}</div>
  <div id="reqs"></div>`;
  if (S.me) loadReqs();
}
async function loadReqs() {
  try {
    const l = await api("/purchases");
    $("#reqs").innerHTML = l.length ? `<h2 class="sec">Your requests</h2><div class="panel list">${l.map((p) => `<div class="li"><span>${p.kind === "vip" ? "VIP subscription" : p.kind === "crate" ? esc(S.catalog.find((c) => c.id === p.caseId)?.name || "Crate") : shards(p.shards)} · ${esc(p.price)} · ${esc(p.method)}</span><span class="st ${p.status}">${p.status}</span><span class="muted">${ago(p.date)}</span></div>`).join("")}</div>` : "";
  } catch (e) {}
}

function loginPage() {
  view().innerHTML = `<div class="panel auth"><h1>Welcome to SkinForge</h1>
  <p class="muted">New accounts start with ${fmt(S.settings.startBalance)} free Shards.</p>
  <div class="field"><label for="u">Username</label><input id="u" maxlength="20" autocomplete="username"></div>
  <div class="field"><label for="p">Password</label><input id="p" type="password" autocomplete="current-password"></div>
  <div class="field"><label for="rc">Referral code (optional, new accounts only)</label><input id="rc" maxlength="16" value="${esc(lsGet("sf_ref") || "")}" autocomplete="off"></div>
  <div class="row"><button class="btn" data-act="login">Log in</button><button class="btn alt" data-act="register">Create account</button></div></div>`;
}

/* ---------- upgrader ---------- */
const U = { sel: new Set(), target: null, q: "", iq: "", crate: "all", sort: "asc", spinning: false, hist: [] };
const allItems = () => S.catalog.flatMap((c) => c.items.map((i) => ({ ...i, crate: c.id })));
const entryItems = () => (S.me?.inventory || []).map((e) => ({ e, it: itemById(e.id) })).filter((x) => x.it);
const miniCard = (it, val, sel, attrs) => `<button class="mini r-${it.rarity} ${sel ? "sel" : ""}" style="--rc:${RARITY[it.rarity].color}" ${attrs}>${skinSVG(it)}<span class="mn">${esc(it.name)}</span><span class="mv">${shards(val)}</span></button>`;
function upState() {
  const inv = entryItems().sort((a, b) => b.e.value - a.e.value);
  U.sel = new Set([...U.sel].filter((id) => inv.some((x) => x.e.uid === id)));
  const V = inv.filter((x) => U.sel.has(x.e.uid)).reduce((s, x) => s + x.e.value, 0);
  const tgt = U.target ? allItems().find((i) => i.id === U.target) : null;
  const chance = tgt && V > 0 && tgt.value > V ? Math.min(0.9, (V / tgt.value) * 0.95) : 0;
  return { inv, V, tgt, chance };
}
function invListHTML() {
  const l = upState().inv.filter((x) => x.it.name.toLowerCase().includes(U.iq));
  return l.length ? `<div class="mgrid">${l.map((x) => miniCard(x.it, x.e.value, U.sel.has(x.e.uid), `data-act="usel" data-uid="${esc(x.e.uid)}"`)).join("")}</div>` : '<p class="muted">No skins here. Open some crates first.</p>';
}
function targetsHTML() {
  const { V } = upState();
  if (!V) return '<p class="muted">Select skins on the left to see the targets you can reach.</p>';
  const l = allItems().filter((i) => (U.crate === "all" || i.crate === U.crate) && i.name.toLowerCase().includes(U.q) && i.value > V && i.value <= V * 90)
    .sort((a, b) => (U.sort === "asc" ? a.value - b.value : b.value - a.value)).slice(0, 60);
  return l.length ? `<div class="mgrid">${l.map((i) => miniCard(i, i.value, U.target === i.id, `data-act="utgt" data-id="${i.id}"`)).join("")}</div>` : '<p class="muted">No skins found. Try another crate or search.</p>';
}
function ringHTML(chance, tgt) {
  const C = 2 * Math.PI * 70;
  const ticks = Array.from({ length: 40 }, (_, i) => `<line x1="90" y1="3" x2="90" y2="${i % 5 === 0 ? 11 : 7}" stroke="rgba(255,255,255,.28)" transform="rotate(${i * 9} 90 90)"/>`).join("");
  return `<div class="ringbox" id="ring"><div class="halo"></div><svg viewBox="0 0 180 180"><defs><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dffb0"/><stop offset="1" stop-color="#1fae5c"/></linearGradient><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a8a"/><stop offset="1" stop-color="#9c1f33"/></linearGradient><linearGradient id="nd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffb066"/></linearGradient></defs><circle cx="90" cy="90" r="86" fill="none" stroke="rgba(255,255,255,.08)"/><circle cx="90" cy="90" r="80" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.1)"/>${ticks}<circle cx="90" cy="90" r="70" fill="none" stroke="url(#lg)" stroke-opacity=".55" stroke-width="14"/><circle cx="90" cy="90" r="70" fill="none" stroke="url(#wg)" stroke-width="14" stroke-linecap="butt" stroke-dasharray="${(chance * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 90 90)"/><circle cx="90" cy="90" r="61" fill="none" stroke="rgba(255,255,255,.08)"/><g id="needle" style="transform-origin:90px 90px"><path d="M90 1 L97 27 L83 27Z" fill="url(#nd)" stroke="rgba(0,0,0,.4)" stroke-width=".6"/><circle cx="90" cy="30" r="2.2" fill="#ff8a2a"/></g></svg><div class="rtxt"><div class="rskin">${tgt ? skinSVG(tgt) : ""}</div><b>${(chance * 100).toFixed(2)}%</b><span>chance to win</span></div><div class="fx" id="fx"></div></div>`;
}
function upgradePage() {
  if (!S.me) { view().innerHTML = needLogin(); return; }
  const { inv, V, tgt, chance } = upState();
  view().innerHTML = `
  <div class="uphead"><h1>Upgrader</h1><p class="muted">Pick skins, pick a target, beat the odds. Chance equals your value divided by the target value, minus a 5% fee. A miss costs you the skins.</p></div>
  <div class="up">
    <section class="upcol panel"><div class="colhead"><b>Your skins</b><span class="muted">${U.sel.size} selected · ${inv.length} total</span></div>
      <div class="row nowrap"><input id="iq" placeholder="Search your skins" value="${esc(U.iq)}" style="flex:1;min-width:0"><button class="btn sm alt" data-act="uall">Top 20</button><button class="btn sm alt" data-act="uclear">Clear</button></div>
      <div class="scrollbox" id="ilist">${invListHTML()}</div></section>
    <section class="upcenter panel">${ringHTML(chance, tgt)}
      <div class="ustats"><div class="ustat"><span>Your value</span>${shards(V)}</div><div class="ustat"><span>Target</span>${tgt ? shards(tgt.value) : "-"}</div><div class="ustat"><span>Multiplier</span><b>${tgt && V ? "x" + (tgt.value / V).toFixed(2) : "-"}</b></div></div>
      <div class="mults"><span class="muted">Quick target</span>${[2, 3, 5, 10, 25].map((m) => `<button class="chip" data-act="umult" data-m="${m}">x${m}</button>`).join("")}</div>
      <div class="utarget">${tgt ? `<div class="iname r-${tgt.rarity}" style="--rc:${RARITY[tgt.rarity].color};color:var(--rc);font-size:1rem">${esc(tgt.name)}</div><div class="muted">${tgt.rarity}</div>` : '<p class="muted">No target selected</p>'}</div>
      <button class="btn lg block" data-act="upgrade-go" ${chance && !U.spinning ? "" : "disabled"}>Upgrade</button>
      <div class="hist">${U.hist.map((h) => `<span class="hd ${h.win ? "w" : "l"}" title="${esc(h.name)} · ${(h.chance * 100).toFixed(1)}%">${h.win ? "WIN" : "LOSS"}</span>`).join("")}</div></section>
    <section class="upcol panel"><div class="colhead"><b>Target skin</b><span class="muted">pick one</span></div>
      <div class="row nowrap"><input id="uq" placeholder="Search skins" value="${esc(U.q)}" style="flex:1;min-width:0"><select id="usort" style="width:auto"><option value="asc" ${U.sort === "asc" ? "selected" : ""}>Cheapest</option><option value="desc" ${U.sort === "desc" ? "selected" : ""}>Priciest</option></select></div>
      <select id="ucrate" style="margin:8px 0"><option value="all">All crates</option>${S.catalog.map((c) => `<option value="${c.id}" ${U.crate === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
      <div class="scrollbox" id="tlist">${targetsHTML()}</div></section>
  </div>`;
}
function pickMult(m) {
  const { V } = upState();
  if (!V) return toast("Select your skins first.", true);
  const c = allItems().filter((i) => i.value > V && i.value <= V * 90).sort((a, b) => Math.abs(a.value - V * m) - Math.abs(b.value - V * m))[0];
  if (!c) return toast("No skin found for that multiplier.", true);
  U.target = c.id; upgradePage();
}
function burst(ok) {
  const fx = $("#fx"); if (!fx) return;
  const cols = ok ? ["#7dffb0", "#ffd54a", "#ff8a2a", "#fff", "#3bd1ff"] : ["#ff5468", "#9c1f33", "#555"];
  for (let i = 0; i < (ok ? 46 : 22); i++) {
    const p = document.createElement("i"), ang = Math.random() * 6.283, d = (ok ? 90 : 60) + Math.random() * 130;
    p.style.cssText = `--x:${Math.cos(ang) * d}px;--y:${Math.sin(ang) * d + (ok ? 0 : 40)}px;--r:${Math.random() * 720 - 360}deg;background:${cols[i % cols.length]};animation-delay:${Math.random() * 0.12}s`;
    fx.appendChild(p);
  }
  setTimeout(() => (fx.innerHTML = ""), 1800);
}
async function doUpgrade() {
  if (U.spinning) return;
  U.spinning = true;
  let r;
  try { r = await api("/upgrade", { method: "POST", body: { uids: [...U.sel], target: U.target } }); }
  catch (e) { U.spinning = false; return toast(e.message, true); }
  $("[data-act=upgrade-go]").disabled = true;
  const ring = $("#ring"), n = $("#needle");
  ring.classList.add("spinning");
  tone(180, 900, 1.2, "sawtooth", 0.025);
  const total = 5 * 360 + r.roll * 360, DUR = 5200, t0 = performance.now();
  let last = 0;
  await new Promise((res) => {
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - k, 4), ang = total * e;
      n.style.transform = `rotate(${ang}deg)`;
      const step = Math.floor(ang / 9);
      if (step !== last) { last = step; tick(700 + 500 * (1 - k), 0.025); }
      k < 1 ? requestAnimationFrame(frame) : res();
    };
    requestAnimationFrame(frame);
  });
  ring.classList.remove("spinning");
  ring.classList.add(r.win ? "won" : "lost");
  burst(r.win); r.win ? winSound() : loseSound();
  await new Promise((res) => setTimeout(res, r.win ? 1300 : 1000));
  S.me.inventory = S.me.inventory.filter((e) => !r.spent.includes(e.uid));
  if (r.entry) S.me.inventory.push(r.entry);
  U.hist.unshift({ win: r.win, name: r.item.name, chance: r.chance }); U.hist = U.hist.slice(0, 10);
  U.sel.clear(); if (r.win) U.target = null;
  U.spinning = false; header();
  if (location.hash.startsWith("#/upgrade")) upgradePage();
  if (r.win) reveal(r.item, r.entry); else toast("The needle missed. Your skins are gone.", true);
}

/* ---------- trade ---------- */
const TR = { name: "", their: null, give: new Set(), want: new Set() };
const tradeList = (l) => l.length ? l.map((x) => esc(itemById(x.id)?.name || "Skin")).join(", ") : "nothing";
function tradePage() {
  if (!S.me) { view().innerHTML = needLogin(); return; }
  view().innerHTML = `<div class="panel"><h1>Trade</h1><p class="muted">Swap skins and Shards with another player. Enter their username, pick what you give and what you want, then send the offer.</p>
  <div class="row"><input id="tname" placeholder="Player username" value="${esc(TR.name)}" style="flex:1;min-width:160px"><button class="btn" data-act="tload">Find player</button></div></div>
  <div id="tbuilder"></div><h2 class="sec">Offers</h2><div class="panel list" id="toffers"><span class="muted">Loading…</span></div>`;
  tradeBuilder(); loadOffers();
}
function tradeBuilder() {
  const el = $("#tbuilder"); if (!el) return;
  if (!TR.their) { el.innerHTML = ""; return; }
  const mine = entryItems().sort((a, b) => b.e.value - a.e.value), theirs = TR.their.inventory.map((e) => ({ e, it: itemById(e.id) })).filter((x) => x.it).sort((a, b) => b.e.value - a.e.value);
  const sum = (l, set) => l.filter((x) => set.has(x.e.uid)).reduce((s, x) => s + x.e.value, 0);
  el.innerHTML = `<div class="two">
    <div class="panel"><b>You give</b><div class="mgrid scrollbox" style="margin:10px 0">${mine.map((x) => miniCard(x.it, x.e.value, TR.give.has(x.e.uid), `data-act="tsel" data-side="give" data-uid="${esc(x.e.uid)}"`)).join("") || '<span class="muted">Empty vault.</span>'}</div>
      <div class="field"><label for="gs">Shards you add</label><input id="gs" type="number" min="0" value="0"></div><div class="muted">Skins selected: ${shards(sum(mine, TR.give))}</div></div>
    <div class="panel"><b>You get from ${esc(TR.their.username)}</b><div class="mgrid scrollbox" style="margin:10px 0">${theirs.map((x) => miniCard(x.it, x.e.value, TR.want.has(x.e.uid), `data-act="tsel" data-side="want" data-uid="${esc(x.e.uid)}"`)).join("") || '<span class="muted">Their vault is empty.</span>'}</div>
      <div class="field"><label for="ws">Shards you ask for</label><input id="ws" type="number" min="0" value="0"></div><div class="muted">Skins selected: ${shards(sum(theirs, TR.want))}</div></div></div>
  <button class="btn" data-act="tsend">Send offer to ${esc(TR.their.username)}</button>`;
}
async function loadOffers() {
  try {
    const l = await api("/trades"), me = S.me.username, box = $("#toffers"); if (!box) return;
    box.innerHTML = l.length ? l.map((t) => {
      const mineOut = t.from === me, other = mineOut ? t.to : t.from;
      const acts = t.status !== "pending" ? `<span class="st ${t.status === "accepted" ? "approved" : t.status === "pending" ? "pending" : "rejected"}">${t.status}</span>`
        : mineOut ? `<button class="btn sm danger" data-act="toffer" data-a="cancel" data-id="${t.id}">Cancel</button>`
        : `<button class="btn sm" data-act="toffer" data-a="accept" data-id="${t.id}">Accept</button> <button class="btn sm danger" data-act="toffer" data-a="decline" data-id="${t.id}">Decline</button>`;
      const g = `${tradeList(t.give)}${t.giveShards ? " + " + fmt(t.giveShards) + " Shards" : ""}`, w = `${tradeList(t.want)}${t.wantShards ? " + " + fmt(t.wantShards) + " Shards" : ""}`;
      return `<div class="li" style="align-items:flex-start"><div style="min-width:0;flex:1"><b>${mineOut ? "To " : "From "}${esc(other)}</b> <span class="muted">${ago(t.date)}</span>
        <div class="muted" style="overflow-wrap:anywhere">${mineOut ? "You give" : "They give"}: ${g}</div><div class="muted" style="overflow-wrap:anywhere">${mineOut ? "You get" : "You give"}: ${w}</div></div><div>${acts}</div></div>`;
    }).join("") : '<span class="muted">No offers yet.</span>';
  } catch (e) {}
}

function vipPage() {
  const v = S.settings.vip, me = S.me, now = Date.now(), st = S.settings;
  if (!v?.enabled) { view().innerHTML = '<div class="panel center"><h2>VIP is not available right now</h2></div>'; return; }
  const active = me && me.vipUntil > now, ready = active && now >= me.nextVipAt;
  const dt = (t) => new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const tm = (t) => new Date(t).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const rewards = [v.dailyShards ? shards(v.dailyShards) : "", ...Object.entries(v.dailyCrates || {}).filter(([, n]) => n > 0).map(([id, n]) => `${n} × ${esc(S.catalog.find((c) => c.id === id)?.name || id)}`)].filter(Boolean);
  const once = [v.onceShards ? shards(v.onceShards) : "", ...Object.entries(v.onceCrates || {}).filter(([, n]) => n > 0).map(([id, n]) => `${n} × ${esc(S.catalog.find((c) => c.id === id)?.name || id)}`)].filter(Boolean);
  const onceHTML = once.length ? `<p class="muted">One-time bonus with each purchase: <b>${once.join(" + ")}</b>${active && me.vipBonus ? " (waiting for your next claim)" : ""}</p>` : "";
  const how = shopMethod === "paypal"
    ? (st.paypalLink ? `<p>Send <b>${esc(v.price)}</b> to the PayPal link below. Write your username <b>${esc(me?.username || "")}</b> in the payment note.</p><a class="btn" target="_blank" rel="noopener" href="${esc(st.paypalLink)}">Open PayPal</a>` : '<p class="muted">PayPal payments are not set up yet.</p>')
    : (st.paysafeAccount || st.paysafeInfo ? `<p>Send <b>${esc(v.price)}</b> to this Paysafe account:</p>${st.paysafeAccount ? `<div class="acct"><code>${esc(st.paysafeAccount)}</code><button class="btn sm alt" data-act="copy" data-v="${esc(st.paysafeAccount)}">Copy</button></div>` : ""}${st.paysafeInfo ? `<p class="pre muted">${esc(st.paysafeInfo)}</p>` : ""}` : '<p class="muted">Paysafe payments are not set up yet.</p>');
  view().innerHTML = `
  <div class="panel vip"><span class="eyebrow">Subscription</span><h1>${esc(v.name)}</h1><p class="muted">${esc(v.perks)}</p>${onceHTML}
    <h2 class="sec" style="margin-top:18px">Every day you get</h2>
    <div class="rewards">${rewards.map((r) => `<div class="rw">${r}</div>`).join("") || '<span class="muted">Rewards are not set yet.</span>'}</div>
    <p style="margin-top:16px"><b>${esc(v.price)}</b> · ${v.days} days of VIP</p></div>
  ${me ? `<div class="panel">${active
    ? `<h2>You are <span class="vipbadge big">VIP</span></h2><p class="muted" style="margin:6px 0 14px">Active until ${dt(me.vipUntil)}</p><button class="btn lg" data-act="vip-claim" ${ready ? "" : "disabled"}>${ready ? "Claim daily rewards" : "Next rewards " + tm(me.nextVipAt)}</button>`
    : '<h2>Not subscribed</h2><p class="muted">Subscribe below to unlock the daily rewards.</p>'}</div>
  <div class="panel"><h2>${active ? "Extend your subscription" : "Subscribe"}</h2>
    <div class="filters"><button class="chip ${shopMethod === "paypal" ? "on" : ""}" data-act="method" data-m="paypal">PayPal</button><button class="chip ${shopMethod === "paysafe" ? "on" : ""}" data-act="method" data-m="paysafe">Paysafe</button></div>
    ${how}
    <div class="field" style="margin-top:14px"><label for="ref">Payment reference</label><input id="ref" maxlength="120" placeholder="Transaction ID or note"></div>
    <button class="btn" data-act="vip-buy">I've paid, send request</button>
    <p class="muted" style="margin-top:10px">VIP is added after the payment is checked. Virtual items only, 18+.</p></div>` : needLogin()}`;
}

function referralPage() {
  if (!S.me) { view().innerHTML = needLogin(); return; }
  const m = S.me, st = S.settings, link = `${location.origin}/?ref=${m.refCode}`;
  view().innerHTML = `<div class="panel"><h1>Referral codes</h1><p class="muted">Create your own code and share it. When a new player uses it, you get ${shards(st.refReferrer)} and they get ${shards(st.refReferee)}.</p></div>
  ${m.refCode ? `<div class="panel center"><div class="muted">Your code</div><div class="refcode">${esc(m.refCode)}</div>
    <div class="acct" style="max-width:520px;margin:12px auto"><code>${esc(link)}</code><button class="btn sm alt" data-act="copy" data-v="${esc(link)}">Copy link</button></div>
    <button class="btn alt sm" data-act="copy" data-v="${esc(m.refCode)}">Copy code</button>
    <p class="muted" style="margin-top:14px">Used by ${m.refUses || 0} player${m.refUses === 1 ? "" : "s"} · ${shards(m.refEarned || 0)} earned</p></div>`
  : `<div class="panel"><h2>Create your code</h2><div class="field"><label for="rcode">Choose a code (3-16 letters or numbers)</label><input id="rcode" maxlength="16" autocomplete="off"></div><button class="btn" data-act="refcreate">Create my code</button></div>`}
  ${m.referredBy ? `<div class="panel muted">You joined with the code <b>${esc(m.referredBy)}</b>.</div>`
  : `<div class="panel"><h2>Have a code?</h2><div class="field"><label for="rin">Enter a friend's code</label><input id="rin" maxlength="16" autocomplete="off"></div><button class="btn" data-act="refredeem">Redeem</button></div>`}`;
}

/* ---------- routing ---------- */
function route() {
  clearInterval(cdTimer);
  const [p, arg] = location.hash.slice(2).split("/");
  ({ "": home, case: () => casePage(arg), daily: dailyPage, inventory: invPage, trade: tradePage, upgrade: upgradePage, vip: vipPage, referral: referralPage, shop: shopPage, login: loginPage }[p || ""] || home)();
  header(); scrollTo(0, 0);
}

async function setSession(r) { lsSet("sf_token", r.token); S.me = r.me; }
async function sell(uids, closeOverlay) {
  try {
    const r = await api("/sell", { method: "POST", body: { uids } });
    S.me.balance = r.balance; S.me.inventory = S.me.inventory.filter((e) => !uids.includes(e.uid));
    toast(`Sold ${r.sold} skin${r.sold > 1 ? "s" : ""} for ${fmt(r.earned)} Shards`);
    if (closeOverlay) $(".overlay")?.remove();
    header(); if (location.hash.startsWith("#/inventory")) invPage();
  } catch (e) { toast(e.message, true); }
}

document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("[data-act]"); if (!t) return;
  const act = t.dataset.act;
  if (act === "logout") ev.preventDefault();
  if (act === "usel") { const id = t.dataset.uid; U.sel.has(id) ? U.sel.delete(id) : U.sel.add(id); upgradePage(); return; }
  if (act === "utgt") { U.target = t.dataset.id; upgradePage(); return; }
  if (act === "upgrade-go") return doUpgrade();
  if (act === "uall") { upState().inv.filter((x) => x.it.name.toLowerCase().includes(U.iq)).slice(0, 20).forEach((x) => U.sel.add(x.e.uid)); upgradePage(); return; }
  if (act === "uclear") { U.sel.clear(); U.target = null; upgradePage(); return; }
  if (act === "umult") return pickMult(+t.dataset.m);
  if (act === "refcreate") {
    try { const r = await api("/referral/create", { method: "POST", body: { code: $("#rcode").value } }); S.me.refCode = r.refCode; toast("Your code is ready!"); referralPage(); }
    catch (e) { toast(e.message, true); }
    return;
  }
  if (act === "refredeem") {
    try { const r = await api("/referral/redeem", { method: "POST", body: { code: $("#rin").value } }); S.me.balance = r.balance; S.me.referredBy = r.referredBy; header(); toast("Code redeemed. Bonus added!"); referralPage(); }
    catch (e) { toast(e.message, true); }
    return;
  }
  if (act === "vip-buy") {
    try { await api("/purchase", { method: "POST", body: { vip: true, method: shopMethod, ref: $("#ref").value } }); toast("Request sent! VIP starts after the payment is checked."); $("#ref").value = ""; }
    catch (e) { toast(e.message, true); }
    return;
  }
  if (act === "vip-claim") {
    try { const r = await api("/vip/claim", { method: "POST" }); S.me.balance = r.balance; S.me.crates = r.crates; S.me.nextVipAt = r.nextVipAt; header(); toast("Daily rewards added!"); vipPage(); }
    catch (e) { toast(e.message, true); }
    return;
  }
  if (act === "copy") { try { await navigator.clipboard.writeText(t.dataset.v); toast("Copied!"); } catch (e) { toast("Select the text and copy it.", true); } return; }
  if (act === "claim") {
    try { const r = await api("/event/" + t.dataset.id + "/claim", { method: "POST" }); S.me.balance = r.balance; S.me.claims = { ...(S.me.claims || {}), [t.dataset.id]: 1 }; header(); toast("Reward added!"); home(); }
    catch (e) { toast(e.message, true); }
    return;
  }
  if (act === "tload") {
    TR.name = $("#tname").value.trim(); TR.give.clear(); TR.want.clear();
    try { TR.their = await api("/player/" + encodeURIComponent(TR.name)); tradeBuilder(); } catch (e) { TR.their = null; tradeBuilder(); toast(e.message, true); }
    return;
  }
  if (act === "tsel") { const set = TR[t.dataset.side], id = t.dataset.uid; const g = $("#gs")?.value, w = $("#ws")?.value; set.has(id) ? set.delete(id) : set.add(id); tradeBuilder(); if ($("#gs")) { $("#gs").value = g; $("#ws").value = w; } return; }
  if (act === "tsend") {
    try {
      await api("/trade", { method: "POST", body: { to: TR.their.username, give: [...TR.give], want: [...TR.want], giveShards: $("#gs").value, wantShards: $("#ws").value } });
      toast("Offer sent!"); TR.give.clear(); TR.want.clear(); TR.their = null; tradeBuilder(); loadOffers();
    } catch (e) { toast(e.message, true); }
    return;
  }
  if (act === "toffer") {
    try {
      await api("/trade/" + t.dataset.id, { method: "POST", body: { action: t.dataset.a } });
      if (t.dataset.a === "accept") { S.me = await api("/me"); header(); toast("Trade completed!"); }
      loadOffers();
    } catch (e) { toast(e.message, true); loadOffers(); }
    return;
  }
  if (act === "open") runOpen(S.catalog.find((c) => c.id === t.dataset.id), "/open", { caseId: t.dataset.id });
  if (act === "daily") runOpen(S.catalog.find((c) => c.daily), "/daily", {});
  if (act === "close") $(".overlay")?.remove();
  if (act === "sell-new") sell([t.dataset.uid], true);
  if (act === "sell") sell([t.dataset.uid]);
  if (act === "sell-low") {
    const uids = S.me.inventory.filter((e) => { const i = itemById(e.id); return i && (i.rarity === "common" || i.rarity === "rare"); }).map((e) => e.uid);
    uids.length ? sell(uids) : toast("No Common or Rare skins to sell.", true);
  }
  if (act === "filter") { invFilter = t.dataset.r; invPage(); }
  if (act === "open-owned") {
    const cs = S.catalog.find((c) => c.id === t.dataset.id), own = (S.me?.crates || []).find((x) => x.caseId === t.dataset.id);
    if (own) runOpen(cs, "/open-crate", { uid: own.uid });
  }
  if (act === "buy-crate") { shopSel = "c:" + t.dataset.id; location.hash = "#/shop"; }
  if (act === "pack-c") { shopSel = "c:" + t.dataset.id; shopPage(); }
  if (act === "pack") { shopSel = +t.dataset.i; shopPage(); }
  if (act === "method") { shopMethod = t.dataset.m; location.hash.startsWith("#/vip") ? vipPage() : shopPage(); }
  if (act === "logout") { lsSet("sf_token", ""); S.me = null; location.hash = "#/"; route(); }
  if (act === "purchase") {
    try {
      await api("/purchase", { method: "POST", body: { ...(typeof shopSel === "string" ? { caseId: shopSel.slice(2) } : { pack: shopSel }), method: shopMethod, ref: $("#ref").value } });
      toast("Request sent! Shards arrive after the payment is checked."); $("#ref").value = ""; loadReqs();
    } catch (e) { toast(e.message, true); }
  }
  if (act === "login" || act === "register") {
    try { await setSession(await api("/" + act, { method: "POST", body: { username: $("#u").value, password: $("#p").value, ref: act === "register" ? $("#rc").value : undefined } })); lsSet("sf_ref", ""); toast("Welcome, " + S.me.username + "!"); location.hash = "#/"; route(); }
    catch (e) { toast(e.message, true); }
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "quick") lsSet("sf_quick", e.target.checked ? "1" : "0");
  if (e.target.id === "mute") lsSet("sf_mute", e.target.checked ? "1" : "0");
});
document.addEventListener("input", (e) => { if (e.target.id === "uq") { U.q = e.target.value.toLowerCase(); $("#tlist").innerHTML = targetsHTML(); } if (e.target.id === "iq") { U.iq = e.target.value.toLowerCase(); $("#ilist").innerHTML = invListHTML(); } });
document.addEventListener("change", (e) => { if (e.target.id === "ucrate") { U.crate = e.target.value; $("#tlist").innerHTML = targetsHTML(); } if (e.target.id === "usort") { U.sort = e.target.value; $("#tlist").innerHTML = targetsHTML(); } });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $(".overlay")?.remove(); });
$("#menuBtn").onclick = () => $("#nav").classList.toggle("open");
addEventListener("hashchange", () => { $("#nav").classList.remove("open"); route(); });

(async function init() {
  try {
    [S.catalog, S.settings, S.news] = await Promise.all([api("/catalog"), api("/settings"), api("/news")]);
  } catch (e) { view().innerHTML = '<div class="panel center"><h2>Could not load the game</h2><p class="muted">Please try again in a moment.</p></div>'; return; }
  if (lsGet("sf_token")) { try { S.me = await api("/me"); } catch (e) { lsSet("sf_token", ""); } }
  const rq = new URLSearchParams(location.search).get("ref");
  if (rq) { lsSet("sf_ref", rq.slice(0, 16)); if (!S.me) location.hash = "#/login"; else location.hash = "#/referral"; }
  route();
})();

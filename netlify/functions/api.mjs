import { getStore } from "@netlify/blobs";
import { randomBytes, randomInt, scryptSync, timingSafeEqual, createHash } from "node:crypto";

export const config = { path: "/api/*" };

/* ---------------- catalog (all names are invented) ---------------- */
const RARITIES = [
  { k: "common", name: "Common", w: 79.92, base: 20 },
  { k: "rare", name: "Rare", w: 15.98, base: 60 },
  { k: "epic", name: "Epic", w: 3.2, base: 180 },
  { k: "legendary", name: "Legendary", w: 0.64, base: 600 },
  { k: "mythic", name: "Mythic", w: 0.26, base: 2500 },
];
const EV_BASE = RARITIES.reduce((s, r) => s + (r.w / 100) * r.base, 0);
const RETURN_RATE = 0.85; // average value of a Shard crate, as a share of its price
const PREMIUM_TARGET = { elite: 500, diamond: 2200, legend: 8000 }; // average value in Shards of the premium crates

const GUNS = [["Rail Rifle", "rifle"], ["Vector SMG", "smg"], ["Pulse Pistol", "pistol"], ["Bolt Sniper", "sniper"], ["Hex Revolver", "pistol"],
  ["Storm Carbine", "rifle"], ["Arc Repeater", "rifle"], ["Nova Blaster", "smg"], ["Viper Auto", "pistol"], ["Longshot", "sniper"]];
const KNIVES = ["Forge Blade", "Shadow Karambit", "Arc Dagger", "Rift Cutter", "Ember Fang", "Storm Talon"];
const MODS = ["Static", "Drift", "Pulse", "Rift", "Grit", "Flux", "Surge", "Edge", "Bloom", "Veil", "Crown"];
const PATTERNS = ["stripes", "dots", "camo", "none"];
const LAYOUT = ["common", "common", "common", "common", "rare", "rare", "rare", "epic", "epic", "legendary", "mythic"];

// [id, name, price in Shards, base hue]
const THEMES = [
  ["scrap", "Scrapyard", 50, 30], ["ember", "Ember Run", 75, 14], ["rookie", "Rookie Crate", 100, 215], ["arctic", "Arctic Ops", 150, 195],
  ["dune", "Dune Raiders", 200, 42], ["jungle", "Jungle Ghost", 250, 130], ["neon", "Neon Syndicate", 300, 150], ["harbor", "Harbor Nights", 400, 225],
  ["crimson", "Crimson Ledger", 500, 350], ["circuit", "Circuit Break", 600, 170], ["obsidian", "Obsidian Vault", 750, 265], ["sunset", "Sunset Strip", 900, 20],
  ["toxic", "Toxic Waste", 1000, 85], ["quantum", "Quantum Cache", 1200, 175], ["vortex", "Vortex Core", 1500, 280], ["steel", "Steel Reign", 1800, 205],
  ["golden", "Golden Forge", 2000, 48], ["phantom", "Phantom Gear", 2500, 255], ["dragon", "Dragon Hoard", 3000, 8], ["glacier", "Glacier Edge", 3500, 188],
  ["thunder", "Thunderstrike", 4000, 55], ["nebula", "Nebula Drop", 5000, 295], ["inferno", "Inferno Vault", 6000, 5], ["sapphire", "Sapphire Cache", 7000, 220],
  ["emerald", "Emerald Throne", 8000, 145], ["titan", "Titan Chest", 9000, 35], ["eclipse", "Eclipse Box", 10000, 275], ["royal", "Royal Treasury", 12000, 300],
  ["apex", "Apex Predator", 15000, 340], ["mythos", "Mythos Vault", 20000, 45],
];
const DEFS = [
  ...THEMES.map(([id, name, price, hue]) => ({ id, name, price, hue })),
  { id: "elite", name: "Premium Elite", real: "2.99 lei", price: 0, target: PREMIUM_TARGET.elite, hue: 25 },
  { id: "diamond", name: "Premium Diamond", real: "9.99 lei", price: 0, target: PREMIUM_TARGET.diamond, hue: 190 },
  { id: "legend", name: "Premium Legend", real: "24.99 lei", price: 0, target: PREMIUM_TARGET.legend, hue: 48 },
  { id: "daily", name: "Daily Crate", price: 0, target: 60, hue: 22, daily: true },
];

// Real-money crates: jackpot-heavy values (top rarities worth far more), average raised ~1.3x
const BOOST = { common: 1.5, rare: 2.5, epic: 6, legendary: 18, mythic: 60 };
const PREMIUM_KNIVES = ["Karambit", "Butterfly Knife", "Stiletto", "Bayonet", "Talon Knife", "Falchion", "Kukri", "Tanto", "Dagger", "Skinning Knife", "Ghost Blade"];
const KNIFE_FLOOR = { elite: 10000, diamond: 25000, legend: 80000 }; // value of the cheapest knife in each premium crate
const CASES = DEFS.map((c, ci) => {
  const m = (c.target ?? c.price * RETURN_RATE) / EV_BASE;
  const word = c.name.split(" ")[c.real ? 1 : 0];
  const seen = {};
  const items = LAYOUT.map((rk, i) => {
    const r = RARITIES.find((x) => x.k === rk);
    const n = LAYOUT.filter((x) => x === rk).length;
    const k = (seen[rk] = (seen[rk] ?? -1) + 1);
    const h = (c.hue + i * 19) % 360;
    const [wname, shape] = c.real ? [PREMIUM_KNIVES[i % PREMIUM_KNIVES.length], "knife"] : rk === "mythic" ? [KNIVES[ci % KNIVES.length], "knife"] : GUNS[(ci * 3 + i * 7) % GUNS.length];
    return {
      id: `${c.id}-${rk}-${k}`,
      name: `${wname} | ${word} ${MODS[(i + ci) % MODS.length]}`,
      shape, pattern: PATTERNS[(i + ci) % 4], rarity: rk,
      colors: [`hsl(${h},68%,52%)`, `hsl(${h},70%,20%)`, rk === "mythic" || c.real ? "hsl(46,95%,65%)" : `hsl(${(h + 35) % 360},85%,78%)`],
      value: c.real ? Math.round((KNIFE_FLOOR[c.id] * BOOST[rk] / BOOST.common) * (1 + 0.08 * k) / 10) * 10 : Math.max(1, Math.round(r.base * m * (0.85 + 0.1 * (k % 4)))),
      chance: +(r.w / n).toFixed(4),
    };
  });
  return { id: c.id, name: c.name, price: c.price, accent: `hsl(${c.hue},75%,55%)`, daily: !!c.daily, real: c.real || "", items };
});
const ITEM_BY_ID = new Map(CASES.flatMap((c) => c.items.map((i) => [i.id, i])));

function roll(c) {
  let n = randomInt(0, 1_000_000), pick = RARITIES[0].k;
  for (const r of RARITIES) { const s = Math.round(r.w * 10000); if (n < s) { pick = r.k; break; } n -= s; }
  const pool = c.items.filter((i) => i.rarity === pick);
  return pool[randomInt(0, pool.length)];
}

/* ---------------- helpers ---------------- */
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const fail = (msg, status = 400, extra = {}) => json({ error: msg, ...extra }, status);
const sha = (s) => createHash("sha256").update(String(s)).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const intIn = (v, def, max) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : def; };
const clean = (s, max) => String(s ?? "").trim().slice(0, max);
const DAY = 86400000;

const DEFAULT_SETTINGS = {
  startBalance: 500,
  paypalLink: "",
  paysafeInfo: "",
  paysafeAccount: "",
  prices: {},
  vip: { enabled: true, name: "SkinForge VIP", price: "19.99 lei / week", days: 7, dailyShards: 150, dailyCrates: { elite: 0, diamond: 0 }, onceShards: 0, onceCrates: { elite: 1, diamond: 0 }, perks: "Claim your VIP rewards every day while your subscription is active." },
  refReferrer: 100,
  refReferee: 100,
  refMax: 50,
  prizeMin: 100000,
  prizes: [10, 5, 3],
  packs: [
    { shards: 1000, price: "€5" }, { shards: 2500, price: "€10" },
    { shards: 7000, price: "€25" }, { shards: 16000, price: "€50" },
  ],
};

function isAdmin(req) {
  const pass = Netlify.env.get("ADMIN_PASSWORD");
  if (!pass) return false;
  const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return timingSafeEqual(sha(given), sha(pass));
}

const hashPw = (pw, salt) => scryptSync(pw, salt, 32).toString("hex");
const safeEq = (a, b) => timingSafeEqual(sha(a), sha(b));
const nameKey = (n) => String(n || "").toLowerCase();
// admin can override crate prices; skin values stay fixed
const priced = (s) => CASES.map((c) => {
  const p = s.prices?.[c.id];
  if (c.daily || p == null) return c;
  return c.real ? { ...c, real: String(p) } : { ...c, price: Math.trunc(Number(p)) };
});

export default async (req) => {
  const store = getStore({ name: "skinforge", consistency: "strong" });
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const m = req.method;
  const body = async () => { try { return await req.json(); } catch { return {}; } };

  const getSettings = async () => {
    const st = (await store.get("settings", { type: "json" })) || {};
    return { ...DEFAULT_SETTINGS, ...st, vip: { ...DEFAULT_SETTINGS.vip, ...(st.vip || {}) } };
  };
  const getUser = (name) => store.get("user:" + nameKey(name), { type: "json" });
  const putUser = (u) => store.setJSON("user:" + nameKey(u.username), u);
  const getPurchases = async () => (await store.get("purchases", { type: "json" })) || [];
  const redeemRef = async (u, code, settings) => {
    const key = "ref:" + String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (key === "ref:") return "Enter a code.";
    if (u.referredBy) return "You already used a referral code.";
    const rec = await store.get(key, { type: "json" });
    if (!rec) return "Code not found.";
    const owner = await getUser(rec.owner);
    if (!owner || nameKey(owner.username) === nameKey(u.username)) return "You can't use your own code.";
    if ((rec.uses || 0) >= settings.refMax) return "This code has reached its limit.";
    rec.uses = (rec.uses || 0) + 1; await store.setJSON(key, rec);
    owner.balance += settings.refReferrer; owner.refUses = (owner.refUses || 0) + 1; owner.refEarned = (owner.refEarned || 0) + settings.refReferrer;
    await putUser(owner);
    u.balance += settings.refReferee; u.referredBy = key.slice(4);
    await putUser(u);
    return null;
  };
  let lbCache = { t: 0, rows: [] };
  const allPlayers = async () => {
    if (Date.now() - lbCache.t < 45_000) return lbCache.rows;
    const list = await store.list({ prefix: "user:" }), rows = [];
    for (const k of list.blobs.slice(0, 500)) {
      const u = await store.get(k.key, { type: "json" });
      if (u) rows.push({ username: u.username, balance: u.balance, items: (u.inventory || []).length, vip: (u.vipUntil || 0) > Date.now() });
    }
    rows.sort((x, y) => y.balance - x.balance);
    lbCache = { t: Date.now(), rows };
    return rows;
  };
  const getNews = async () => (await store.get("news", { type: "json" })) || { announcements: [], events: [] };

  async function authUser() {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return null;
    const s = await store.get("sess:" + sha(token).toString("hex"), { type: "json" });
    if (!s || s.exp < Date.now()) return null;
    return getUser(s.u);
  }
  const view = (u) => ({
    username: u.username, balance: u.balance, inventory: u.inventory, lastDaily: u.lastDaily || 0,
    nextDailyAt: (u.lastDaily || 0) + DAY, stats: u.stats, crates: u.crates || [], claims: u.claims || {}, vipUntil: u.vipUntil || 0, nextVipAt: (u.lastVip || 0) + DAY, vipBonus: !!u.vipBonus,
    refCode: u.refCode || "", refUses: u.refUses || 0, refEarned: u.refEarned || 0, referredBy: u.referredBy || "",
  });

  try {
    const [a, b, c] = parts;

    /* ---------- public ---------- */
    if (a === "catalog" && m === "GET") return json(priced(await getSettings()));
    if (a === "settings" && m === "GET") {
      const s = await getSettings();
      return json({ paypalLink: s.paypalLink, paysafeInfo: s.paysafeInfo, paysafeAccount: s.paysafeAccount, vip: s.vip, refReferrer: s.refReferrer, refReferee: s.refReferee, prizeMin: s.prizeMin, prizes: s.prizes, packs: s.packs, startBalance: s.startBalance });
    }
    if (a === "leaderboard" && m === "GET") {
      const s = await getSettings(), rows = await allPlayers();
      return json({ min: s.prizeMin, prizes: s.prizes, top: rows.slice(0, 10).map((r) => ({ username: r.username, balance: r.balance, vip: r.vip, qualified: r.balance >= s.prizeMin })) });
    }
    if (a === "news" && m === "GET") {
      const n = await getNews(), now = Date.now();
      return json({
        announcements: n.announcements.sort((x, y) => (y.pinned - x.pinned) || (y.date - x.date)).slice(0, 10),
        events: n.events.filter((e) => e.end > now).sort((x, y) => x.start - y.start),
      });
    }

    if ((a === "register" || a === "login") && m === "POST") {
      const d = await body();
      const username = clean(d.username, 20), password = String(d.password ?? "");
      if (a === "register") {
        if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return fail("Username must be 3-20 letters, numbers or underscores.");
        if (password.length < 6 || password.length > 100) return fail("Password must have at least 6 characters.");
        if (await getUser(username)) return fail("That username is taken.", 409);
        const settings = await getSettings();
        const salt = randomBytes(16).toString("hex");
        const u = {
          username, salt, hash: hashPw(password, salt), balance: settings.startBalance, inventory: [],
          lastDaily: 0, createdAt: Date.now(), stats: { opened: 0, spent: 0 },
        };
        await putUser(u);
        if (d.ref) { try { await redeemRef(u, d.ref, settings); } catch (e) {} }
        var user = u;
      } else {
        const u = await getUser(username);
        if (!u || !safeEq(hashPw(password, u.salt), u.hash)) { await sleep(400); return fail("Wrong username or password.", 401); }
        user = u;
      }
      const token = randomBytes(32).toString("hex");
      await store.setJSON("sess:" + sha(token).toString("hex"), { u: user.username, exp: Date.now() + 30 * DAY });
      return json({ token, me: view(user) });
    }

    /* ---------- admin ---------- */
    if (a === "admin") {
      if (!Netlify.env.get("ADMIN_PASSWORD")) return fail("ADMIN_PASSWORD is not set in Netlify.", 500);
      if (!isAdmin(req)) { await sleep(500); return fail("Wrong password.", 401); }
      if (b === "auth") return json({ ok: true });

      if (b === "overview") {
        const list = await store.list({ prefix: "user:" });
        const pending = (await getPurchases()).filter((p) => p.status === "pending").length;
        return json({ users: list.blobs.length, pending });
      }
      if (b === "purchases" && m === "GET") return json((await getPurchases()).sort((x, y) => y.date - x.date));
      if (b === "purchases" && m === "POST" && c) {
        const d = await body();
        const list = await getPurchases();
        const p = list.find((x) => x.id === c);
        if (!p) return fail("Request not found.", 404);
        if (p.status !== "pending") return fail("Request already handled.");
        if (d.action === "approve") {
          const u = await getUser(p.username);
          if (!u) return fail("User no longer exists.");
          if (p.kind === "crate") { u.crates = u.crates || []; u.crates.push({ uid: randomBytes(6).toString("hex"), caseId: p.caseId }); }
          else if (p.kind === "vip") { const vp = (await getSettings()).vip; u.vipUntil = Math.max(Date.now(), u.vipUntil || 0) + vp.days * DAY; u.vipBonus = true; }
          else u.balance += p.shards;
          await putUser(u); p.status = "approved";
        } else if (d.action === "reject") p.status = "rejected";
        else return fail("Invalid action.");
        p.handledAt = Date.now();
        await store.setJSON("purchases", list);
        return json({ ok: true });
      }
      if (b === "leaderboard" && m === "GET") {
        lbCache.t = 0;
        const s = await getSettings(), rows = await allPlayers();
        return json({ min: s.prizeMin, prizes: s.prizes, top: rows.slice(0, 50).map((r) => ({ ...r, qualified: r.balance >= s.prizeMin })) });
      }
      if (b === "users" && m === "GET") {
        const list = await store.list({ prefix: "user:" });
        const q = nameKey(url.searchParams.get("q"));
        const users = [];
        for (const k of list.blobs.slice(0, 300)) {
          const u = await store.get(k.key, { type: "json" });
          if (u && (!q || nameKey(u.username).includes(q)))
            users.push({ username: u.username, balance: u.balance, items: u.inventory.length, crates: (u.crates || []).length, vipUntil: u.vipUntil || 0, createdAt: u.createdAt, stats: u.stats });
        }
        return json(users.sort((x, y) => y.createdAt - x.createdAt));
      }
      if (b === "users" && c && m === "POST") {
        const d = await body();
        const u = await getUser(c);
        if (!u) return fail("User not found.", 404);
        if (d.crateId) {
          const cs = CASES.find((x) => x.id === d.crateId && x.real);
          const n = Math.trunc(Number(d.count));
          if (!cs) return fail("Choose a premium crate.");
          if (!Number.isFinite(n) || n < 1 || n > 50) return fail("Count must be 1-50.");
          u.crates = u.crates || [];
          for (let i = 0; i < n; i++) u.crates.push({ uid: randomBytes(6).toString("hex"), caseId: cs.id });
          await putUser(u);
          return json({ ok: true, crates: u.crates.length });
        }
        if (d.vipDays !== undefined) {
          const n = Math.trunc(Number(d.vipDays));
          if (!Number.isFinite(n) || n === 0 || Math.abs(n) > 3650) return fail("Enter VIP days (negative removes).");
          const now = Date.now();
          u.vipUntil = n > 0 ? Math.max(now, u.vipUntil || 0) + n * DAY : Math.max(0, (u.vipUntil || 0) + n * DAY);
          if (n > 0) u.vipBonus = true;
          await putUser(u);
          return json({ ok: true, vipUntil: u.vipUntil });
        }
        const amt = Math.trunc(Number(d.amount));
        if (!Number.isFinite(amt) || Math.abs(amt) > 10_000_000) return fail("Invalid amount.");
        u.balance = Math.max(0, u.balance + amt);
        await putUser(u);
        return json({ ok: true, balance: u.balance });
      }
      if (b === "users" && c && m === "DELETE") { await store.delete("user:" + nameKey(c)); return json({ ok: true }); }
      if (b === "news" && m === "GET") return json(await getNews());
      if (b === "news" && m === "POST") {
        const d = await body(), n = await getNews();
        const title = clean(d.title, 120), text = clean(d.text, 1000);
        if (d.type === "announcement") {
          if (!title) return fail("Add a title.");
          n.announcements.unshift({ id: randomBytes(5).toString("hex"), title, text, pinned: !!d.pinned, date: Date.now() });
          n.announcements = n.announcements.slice(0, 30);
        } else if (d.type === "event") {
          const start = Number(d.start), end = Number(d.end), reward = Math.max(0, Math.min(1_000_000, Math.trunc(Number(d.reward)) || 0));
          if (!title || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return fail("Add a title and valid start and end dates.");
          n.events.push({ id: randomBytes(5).toString("hex"), title, text, start, end, reward });
          n.events = n.events.slice(-30);
        } else return fail("Invalid type.");
        await store.setJSON("news", n);
        return json({ ok: true });
      }
      if (b === "news" && m === "DELETE" && c) {
        const n = await getNews();
        n.announcements = n.announcements.filter((x) => x.id !== c); n.events = n.events.filter((x) => x.id !== c);
        await store.setJSON("news", n);
        return json({ ok: true });
      }
      if (b === "settings" && m === "GET")
        return json({ ...(await getSettings()), crates: CASES.filter((x) => !x.daily).map((x) => ({ id: x.id, name: x.name, real: !!x.real, default: x.real || x.price })) });
      if (b === "settings" && m === "PUT") {
        const d = await body();
        const link = clean(d.paypalLink, 300);
        const packs = (Array.isArray(d.packs) ? d.packs : []).slice(0, 8)
          .map((p) => ({ shards: Math.trunc(Number(p.shards)), price: clean(p.price, 20) }))
          .filter((p) => p.shards > 0 && p.shards <= 10_000_000 && p.price);
        const prices = {};
        for (const cs of CASES) {
          if (cs.daily) continue;
          const v = d.prices?.[cs.id];
          if (v == null || v === "") continue;
          if (cs.real) prices[cs.id] = clean(v, 20);
          else { const n = Math.trunc(Number(v)); if (n > 0 && n <= 10_000_000) prices[cs.id] = n; }
        }
        const v = d.vip || {}, cnt = (x) => Math.max(0, Math.min(20, Math.trunc(Number(x)) || 0));
        const vip = {
          enabled: !!v.enabled, name: clean(v.name, 40) || "SkinForge VIP", price: clean(v.price, 40) || "19.99 lei / week",
          days: Math.max(1, Math.min(365, Math.trunc(Number(v.days)) || 7)),
          dailyShards: Math.max(0, Math.min(1_000_000, Math.trunc(Number(v.dailyShards)) || 0)),
          dailyCrates: { elite: cnt(v.elite), diamond: cnt(v.diamond) },
          onceShards: Math.max(0, Math.min(1_000_000, Math.trunc(Number(v.onceShards)) || 0)),
          onceCrates: { elite: cnt(v.onceElite), diamond: cnt(v.onceDiamond) }, perks: clean(v.perks, 500),
        };
        if (link && !/^https:\/\//i.test(link)) return fail("PayPal link must start with https://");
        await store.setJSON("settings", {
          startBalance: Math.max(0, Math.min(1_000_000, Math.trunc(Number(d.startBalance)) || 0)),
          paypalLink: link, paysafeInfo: clean(d.paysafeInfo, 1000), paysafeAccount: clean(d.paysafeAccount, 200), prices, vip, refReferrer: intIn(d.refReferrer, 100, 100000), refReferee: intIn(d.refReferee, 100, 100000), refMax: intIn(d.refMax, 50, 100000), prizeMin: intIn(d.prizeMin, 100000, 1_000_000_000), prizes: [0, 1, 2].map((i) => intIn((d.prizes || [])[i], [10, 5, 3][i], 100000)), packs: packs.length ? packs : DEFAULT_SETTINGS.packs,
        });
        return json({ ok: true });
      }
      return fail("Not found.", 404);
    }

    /* ---------- logged-in player ---------- */
    const u = await authUser();
    if (!u) return fail("Please log in.", 401);

    if (a === "me" && m === "GET") return json(view(u));

    if (a === "open" && m === "POST") {
      const d = await body();
      const cs = priced(await getSettings()).find((x) => x.id === d.caseId && !x.daily && !x.real);
      if (!cs) return fail("Unknown crate.");
      if (u.balance < cs.price) return fail("Not enough Shards.");
      if (u.inventory.length >= 2000) return fail("Inventory is full. Sell some skins first.");
      const item = roll(cs);
      u.balance -= cs.price; u.stats.opened++; u.stats.spent += cs.price;
      const entry = { uid: randomBytes(6).toString("hex"), id: item.id, value: item.value, at: Date.now() };
      u.inventory.push(entry);
      await putUser(u);
      return json({ item, entry, balance: u.balance });
    }

    if (a === "open-crate" && m === "POST") {
      const d = await body();
      u.crates = u.crates || [];
      const idx = u.crates.findIndex((x) => x.uid === d.uid);
      if (idx < 0) return fail("Crate not found.");
      if (u.inventory.length >= 2000) return fail("Inventory is full. Sell some skins first.");
      const cs = CASES.find((x) => x.id === u.crates[idx].caseId);
      if (!cs) return fail("Unknown crate.");
      const item = roll(cs);
      u.crates.splice(idx, 1); u.stats.opened++;
      const entry = { uid: randomBytes(6).toString("hex"), id: item.id, value: item.value, at: Date.now() };
      u.inventory.push(entry);
      await putUser(u);
      return json({ item, entry, balance: u.balance });
    }

    if (a === "daily" && m === "POST") {
      const next = (u.lastDaily || 0) + DAY;
      if (Date.now() < next) return fail("Your Daily Crate is not ready yet.", 429, { nextDailyAt: next });
      const cs = CASES.find((x) => x.daily);
      const item = roll(cs);
      u.lastDaily = Date.now(); u.stats.opened++;
      const entry = { uid: randomBytes(6).toString("hex"), id: item.id, value: item.value, at: Date.now() };
      u.inventory.push(entry);
      await putUser(u);
      return json({ item, entry, balance: u.balance, nextDailyAt: u.lastDaily + DAY });
    }

    if (a === "upgrade" && m === "POST") {
      const d = await body();
      const ids = new Set((Array.isArray(d.uids) ? d.uids : []).slice(0, 20).map(String));
      const target = ITEM_BY_ID.get(String(d.target));
      if (!target || !ids.size) return fail("Pick items and a target skin.");
      const used = u.inventory.filter((e) => ids.has(e.uid));
      if (used.length !== ids.size) return fail("Some items were not found.");
      const V = used.reduce((s, e) => s + e.value, 0), T = target.value;
      if (T <= V) return fail("The target must be worth more than your items.");
      const chance = Math.min(0.9, (V / T) * 0.95);
      if (chance < 0.01) return fail("Chance is too low. The minimum is 1%.");
      const roll01 = randomInt(0, 1_000_000) / 1_000_000, win = roll01 < chance;
      u.inventory = u.inventory.filter((e) => !ids.has(e.uid));
      let entry = null;
      if (win) { entry = { uid: randomBytes(6).toString("hex"), id: target.id, value: T, at: Date.now() }; u.inventory.push(entry); }
      u.stats.upgrades = (u.stats.upgrades || 0) + 1;
      await putUser(u);
      return json({ win, chance, roll: roll01, item: target, entry, spent: [...ids] });
    }

    if (a === "player" && b && m === "GET") {
      const o = await getUser(b);
      if (!o) return fail("Player not found.", 404);
      return json({ username: o.username, inventory: o.inventory.map(({ uid, id, value }) => ({ uid, id, value })) });
    }
    if (a === "trades" && m === "GET") {
      const all = (await store.get("trades", { type: "json" })) || [];
      return json(all.filter((t) => t.from === u.username || t.to === u.username).sort((x, y) => y.date - x.date).slice(0, 40));
    }
    if (a === "trade" && m === "POST" && !b) {
      const d = await body();
      const o = await getUser(clean(d.to, 20));
      if (!o || nameKey(o.username) === nameKey(u.username)) return fail("Choose another player.");
      const pick = (inv, ids) => {
        const s = new Set((Array.isArray(ids) ? ids : []).slice(0, 20).map(String));
        const l = inv.filter((e) => s.has(e.uid));
        return l.length === s.size ? l.map(({ uid, id, value }) => ({ uid, id, value })) : null;
      };
      const give = pick(u.inventory, d.give), want = pick(o.inventory, d.want);
      if (!give || !want) return fail("Some items are not available.");
      const gs = Math.max(0, Math.trunc(Number(d.giveShards)) || 0), ws = Math.max(0, Math.trunc(Number(d.wantShards)) || 0);
      if (gs > u.balance) return fail("Not enough Shards.");
      if (!give.length && !want.length && !gs && !ws) return fail("Add something to the trade.");
      const all = (await store.get("trades", { type: "json" })) || [];
      if (all.filter((t) => t.from === u.username && t.status === "pending").length >= 10) return fail("You have too many open offers.");
      all.push({ id: randomBytes(5).toString("hex"), from: u.username, to: o.username, give, want, giveShards: gs, wantShards: ws, status: "pending", date: Date.now() });
      await store.setJSON("trades", all.slice(-500));
      return json({ ok: true });
    }
    if (a === "trade" && m === "POST" && b) {
      const d = await body();
      const all = (await store.get("trades", { type: "json" })) || [];
      const t = all.find((x) => x.id === b);
      if (!t || t.status !== "pending") return fail("Offer not available.", 404);
      if (d.action === "cancel") { if (t.from !== u.username) return fail("Not your offer.", 403); t.status = "cancelled"; }
      else if (d.action === "decline") { if (t.to !== u.username) return fail("Not your offer.", 403); t.status = "declined"; }
      else if (d.action === "accept") {
        if (t.to !== u.username) return fail("Not your offer.", 403);
        const f = await getUser(t.from);
        const has = (inv, l) => l.every((x) => inv.some((e) => e.uid === x.uid));
        if (!f || !has(f.inventory, t.give) || !has(u.inventory, t.want) || f.balance < t.giveShards || u.balance < t.wantShards) {
          t.status = "failed"; await store.setJSON("trades", all);
          return fail("This offer is no longer valid.", 409);
        }
        const gs = new Set(t.give.map((x) => x.uid)), ws = new Set(t.want.map((x) => x.uid));
        const gi = f.inventory.filter((e) => gs.has(e.uid)), wi = u.inventory.filter((e) => ws.has(e.uid));
        f.inventory = f.inventory.filter((e) => !gs.has(e.uid)).concat(wi);
        u.inventory = u.inventory.filter((e) => !ws.has(e.uid)).concat(gi);
        f.balance += t.wantShards - t.giveShards; u.balance += t.giveShards - t.wantShards;
        await putUser(f); await putUser(u); t.status = "accepted";
      } else return fail("Invalid action.");
      t.handledAt = Date.now();
      await store.setJSON("trades", all);
      return json({ ok: true });
    }

    if (a === "event" && b && c === "claim" && m === "POST") {
      const n = await getNews(), e = n.events.find((x) => x.id === b), now = Date.now();
      if (!e || now < e.start || now > e.end) return fail("This event is not active.");
      if (!e.reward) return fail("This event has no reward.");
      u.claims = u.claims || {};
      if (u.claims[e.id]) return fail("You already claimed this reward.");
      u.claims[e.id] = 1; u.balance += e.reward;
      await putUser(u);
      return json({ balance: u.balance });
    }

    if (a === "vip" && b === "claim" && m === "POST") {
      const vp = (await getSettings()).vip, now = Date.now();
      if ((u.vipUntil || 0) <= now) return fail("You need an active VIP subscription.", 403);
      const next = (u.lastVip || 0) + DAY;
      if (now < next) return fail("Your daily VIP rewards are not ready yet.", 429, { nextVipAt: next });
      u.crates = u.crates || [];
      for (const [id, n] of Object.entries(vp.dailyCrates || {}))
        for (let i = 0; i < n; i++) u.crates.push({ uid: randomBytes(6).toString("hex"), caseId: id });
      if (u.vipBonus) {
        for (const [id, n] of Object.entries(vp.onceCrates || {}))
          for (let i = 0; i < n; i++) u.crates.push({ uid: randomBytes(6).toString("hex"), caseId: id });
        u.balance += vp.onceShards || 0; u.vipBonus = false;
      }
      u.balance += vp.dailyShards || 0; u.lastVip = now;
      await putUser(u);
      return json({ balance: u.balance, crates: u.crates, nextVipAt: now + DAY });
    }

    if (a === "referral" && b === "create" && m === "POST") {
      const d = await body(), code = clean(d.code, 16).toUpperCase();
      if (u.refCode) return fail("You already have a referral code.");
      if (!/^[A-Z0-9]{3,16}$/.test(code)) return fail("Use 3-16 letters or numbers.");
      if (await store.get("ref:" + code, { type: "json" })) return fail("That code is taken.", 409);
      await store.setJSON("ref:" + code, { owner: u.username, uses: 0 });
      u.refCode = code; await putUser(u);
      return json({ refCode: code });
    }
    if (a === "referral" && b === "redeem" && m === "POST") {
      const d = await body(), err = await redeemRef(u, d.code, await getSettings());
      if (err) return fail(err);
      return json({ balance: u.balance, referredBy: u.referredBy });
    }

    if (a === "sell" && m === "POST") {
      const d = await body();
      const uids = new Set((Array.isArray(d.uids) ? d.uids : []).slice(0, 500).map(String));
      let sum = 0, n = 0;
      u.inventory = u.inventory.filter((e) => { if (uids.has(e.uid)) { sum += e.value; n++; return false; } return true; });
      if (!n) return fail("Nothing to sell.");
      u.balance += sum;
      await putUser(u);
      return json({ sold: n, earned: sum, balance: u.balance });
    }

    if (a === "purchase" && m === "POST") {
      const d = await body();
      const settings = await getSettings();
      let pack, kind = "shards", caseId = null;
      if (d.vip) {
        if (!settings.vip.enabled) return fail("VIP is not available right now.");
        kind = "vip"; pack = { shards: 0, price: settings.vip.price };
      } else if (d.caseId) {
        const cs = priced(settings).find((x) => x.id === d.caseId && x.real);
        if (!cs) return fail("Unknown crate.");
        kind = "crate"; caseId = cs.id; pack = { shards: 0, price: cs.real };
      } else {
        pack = settings.packs[Math.trunc(Number(d.pack))];
        if (!pack) return fail("Choose a pack.");
      }
      if (!["paypal", "paysafe"].includes(d.method)) return fail("Choose a payment method.");
      const ref = clean(d.ref, 120);
      if (ref.length < 3) return fail("Add your payment reference (transaction ID or note).");
      const list = await getPurchases();
      if (list.filter((p) => p.username === u.username && p.status === "pending").length >= 5) return fail("You already have 5 pending requests.");
      list.push({ id: randomBytes(5).toString("hex"), kind, caseId, username: u.username, shards: pack.shards, price: pack.price, method: d.method, ref, status: "pending", date: Date.now() });
      await store.setJSON("purchases", list);
      return json({ ok: true });
    }
    if (a === "purchases" && m === "GET")
      return json((await getPurchases()).filter((p) => p.username === u.username).sort((x, y) => y.date - x.date).slice(0, 30));

    return fail("Not found.", 404);
  } catch (e) {
    return fail("Server error.", 500);
  }
};


const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n).toLocaleString("en-US");
const ago = (t) => new Date(t).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

const RARITY = {
  common: { name: "Common", color: "#8a94a6" },
  rare: { name: "Rare", color: "#4b8bff" },
  epic: { name: "Epic", color: "#9b5cff" },
  legendary: { name: "Legendary", color: "#ff3d7f" },
  mythic: { name: "Mythic", color: "#ffc83d" },
};

const SHARD = `<svg class="shard" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 21 7v10l-9 5.5L3 17V7z" fill="#ff7a1a"/><path d="M12 1.5 21 7l-9 5.5L3 7z" fill="#ffb066"/><path d="M12 12.5v10L3 17V7z" fill="#d9560a"/></svg>`;
const shards = (n) => `<span class="amt">${SHARD}${fmt(n)}</span>`;

const SHAPES = {
  rifle: ["M6 38 L52 34 L52 56 L30 58 L22 72 L8 72 Z", "M52 32 L130 32 L130 56 L52 56 Z", "M130 36 L196 36 L196 52 L130 52 Z", "M196 40 L236 40 L236 46 L196 46 Z", "M96 56 L116 56 L110 84 L92 84 Z", "M60 56 L76 56 L72 82 L58 82 Z", "M120 26 L152 26 L152 32 L120 32 Z"],
  smg: ["M14 40 L42 40 L42 52 L14 52 Z", "M42 36 L170 36 L170 56 L42 56 Z", "M170 40 L214 40 L214 48 L170 48 Z", "M110 56 L128 56 L128 92 L110 92 Z", "M62 56 L78 56 L74 84 L60 84 Z", "M96 30 L140 30 L140 36 L96 36 Z"],
  pistol: ["M70 32 L170 32 L170 52 L70 52 Z", "M170 36 L188 36 L188 48 L170 48 Z", "M76 52 L106 52 L98 88 L72 88 Z", "M106 52 L132 52 L132 58 L110 58 Z", "M78 26 L90 26 L90 32 L78 32 Z"],
  sniper: ["M4 42 L62 38 L62 60 L32 64 L24 78 L6 78 Z", "M62 36 L150 36 L150 54 L62 54 Z", "M150 42 L238 42 L238 48 L150 48 Z", "M80 20 L142 20 L142 30 L80 30 Z", "M90 30 L96 30 L96 36 L90 36 Z", "M126 30 L132 30 L132 36 L126 36 Z", "M104 54 L120 54 L116 70 L102 70 Z"],
  knife: ["M40 52 C96 22 176 22 230 52 C176 64 96 64 40 52 Z", "M6 46 L38 46 L38 58 L6 58 Z", "M38 40 L45 40 L45 64 L38 64 Z"],
};
let _uid = 0;
function skinSVG(it) {
  const n = ++_uid, [a, b, c] = it.colors, P = SHAPES[it.shape] || SHAPES.rifle;
  const paths = P.map((d) => `<path d="${d}"/>`).join("");
  let pat = "";
  if (it.pattern === "stripes") pat = Array.from({ length: 16 }, (_, i) => `<rect x="${-30 + i * 18}" y="-20" width="6" height="150" transform="rotate(24 120 50)" fill="${esc(c)}" opacity=".6"/>`).join("");
  else if (it.pattern === "dots") pat = Array.from({ length: 60 }, (_, i) => `<circle cx="${(i % 12) * 20 + (Math.floor(i / 12) % 2) * 10 + 6}" cy="${Math.floor(i / 12) * 20 + 10}" r="3.2" fill="${esc(c)}" opacity=".7"/>`).join("");
  else if (it.pattern === "camo") pat = Array.from({ length: 22 }, (_, i) => `<ellipse cx="${(i * 47) % 240}" cy="${(i * 31) % 100}" rx="${10 + (i % 4) * 5}" ry="${6 + (i % 3) * 4}" fill="${esc(c)}" opacity=".55" transform="rotate(${i * 37} ${(i * 47) % 240} ${(i * 31) % 100})"/>`).join("");
  return `<svg class="skin" viewBox="0 0 240 100" aria-hidden="true"><defs><linearGradient id="g${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${esc(a)}"/><stop offset="1" stop-color="${esc(b)}"/></linearGradient><clipPath id="c${n}">${paths}</clipPath></defs><g fill="url(#g${n})" stroke="rgba(0,0,0,.45)" stroke-width="1">${paths}</g><g clip-path="url(#c${n})">${pat}<rect x="0" y="0" width="240" height="46" fill="#fff" opacity=".07"/></g></svg>`;
}

function itemCard(it, extra = "") {
  const r = RARITY[it.rarity];
  return `<div class="item r-${it.rarity}" style="--rc:${r.color}">${skinSVG(it)}<div class="iname">${esc(it.name)}</div>${extra}</div>`;
}

async function api(path, opts = {}, tokenKey = "sf_token") {
  const headers = { "Content-Type": "application/json" };
  let t = null; try { t = (tokenKey === "sf_admin" ? sessionStorage : localStorage).getItem(tokenKey); } catch (e) {}
  if (t) headers.Authorization = "Bearer " + t;
  const r = await fetch("/api" + path, { method: opts.method || "GET", headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || "Error " + r.status); e.status = r.status; e.data = data; throw e; }
  return data;
}

function toast(msg, bad) {
  let box = $("#toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = "toast" + (bad ? " bad" : "");
  t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 3800);
}

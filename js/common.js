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
  rifle: {
    grip: ["M4 44 L18 40 L56 42 L56 62 L30 66 L22 78 L8 76 Z", "M96 60 L118 60 L112 90 L90 90 Z", "M62 60 L80 60 L74 88 L58 88 Z"],
    metal: ["M190 42 L234 42 L234 48 L190 48 Z", "M228 39 L240 39 L240 51 L228 51 Z", "M70 28 L124 28 L124 34 L70 34 Z", "M196 34 L202 34 L202 42 L196 42 Z", "M84 60 L106 60 L104 68 L86 68 Z"],
    body: ["M56 36 L128 34 L132 40 L132 60 L56 62 Z", "M132 38 L190 38 L190 54 L132 56 Z"],
    dark: ["M84 42 L112 42 L112 46 L84 46 Z", "M150 42 L184 42 L184 46 L150 46 Z"],
  },
  smg: {
    grip: ["M10 42 L44 40 L44 54 L10 52 Z", "M104 58 L124 58 L120 94 L100 94 Z", "M64 58 L82 58 L76 86 L60 86 Z"],
    metal: ["M214 44 L236 44 L236 50 L214 50 Z", "M90 30 L140 30 L140 36 L90 36 Z", "M84 58 L100 58 L98 66 L86 66 Z"],
    body: ["M44 38 L170 36 L172 56 L44 58 Z", "M170 40 L214 42 L214 52 L170 54 Z"],
    dark: ["M120 42 L150 42 L150 46 L120 46 Z", "M180 44 L208 44 L208 48 L180 48 Z"],
  },
  pistol: {
    grip: ["M66 50 L146 50 L146 56 L108 58 L98 92 L70 92 L74 58 L66 56 Z"],
    metal: ["M184 34 L196 34 L196 46 L184 46 Z", "M104 56 L132 56 L130 66 L108 66 Z", "M70 25 L80 25 L80 30 L70 30 Z", "M168 25 L176 25 L176 30 L168 30 Z"],
    body: ["M62 30 L178 30 L184 36 L184 50 L62 50 Z"],
    dark: ["M146 33 L151 33 L151 47 L146 47 Z", "M155 33 L160 33 L160 47 L155 47 Z", "M164 33 L169 33 L169 47 L164 47 Z"],
  },
  sniper: {
    grip: ["M4 46 L64 40 L64 64 L34 68 L24 82 L6 80 Z", "M104 56 L122 56 L118 72 L102 72 Z"],
    metal: ["M156 43 L238 43 L238 49 L156 49 Z", "M232 40 L240 40 L240 52 L232 52 Z", "M78 20 L146 20 L146 30 L78 30 Z", "M72 17 L82 17 L82 33 L72 33 Z", "M142 17 L152 17 L152 33 L142 33 Z", "M90 30 L96 30 L96 38 L90 38 Z", "M126 30 L132 30 L132 38 L126 38 Z", "M130 34 L148 31 L148 36 L130 39 Z"],
    body: ["M64 38 L156 38 L156 56 L64 58 Z"],
    dark: ["M70 42 L100 42 L100 46 L70 46 Z"],
  },
  knife: {
    grip: ["M4 46 L36 46 L36 62 L4 62 Z"],
    metal: ["M36 42 L46 42 L46 66 L36 66 Z", "M0 48 L6 48 L6 60 L0 60 Z"],
    body: ["M42 52 C86 22 170 20 232 52 C176 62 90 64 42 52 Z"],
    dark: ["M60 47 C100 34 170 32 218 50 C170 42 100 42 60 47 Z"],
    light: ["M48 54 C96 61 176 59 228 52 C176 57 96 57 48 54 Z"],
  },
};
let _uid = 0;
function skinSVG(it) {
  const n = ++_uid, [a, b, c] = it.colors, S = SHAPES[it.shape] || SHAPES.rifle;
  const P = (l) => (S[l] || []).map((d) => `<path d="${d}"/>`).join("");
  let pat = "";
  if (it.pattern === "stripes") pat = Array.from({ length: 16 }, (_, i) => `<rect x="${-30 + i * 18}" y="-20" width="6" height="150" transform="rotate(24 120 50)" fill="${esc(c)}" opacity=".6"/>`).join("");
  else if (it.pattern === "dots") pat = Array.from({ length: 60 }, (_, i) => `<circle cx="${(i % 12) * 20 + (Math.floor(i / 12) % 2) * 10 + 6}" cy="${Math.floor(i / 12) * 20 + 10}" r="3.2" fill="${esc(c)}" opacity=".7"/>`).join("");
  else if (it.pattern === "camo") pat = Array.from({ length: 22 }, (_, i) => `<ellipse cx="${(i * 47) % 240}" cy="${(i * 31) % 100}" rx="${10 + (i % 4) * 5}" ry="${6 + (i % 3) * 4}" fill="${esc(c)}" opacity=".55" transform="rotate(${i * 37} ${(i * 47) % 240} ${(i * 31) % 100})"/>`).join("");
  const wear = Array.from({ length: 9 }, (_, i) => `<line x1="${20 + i * 24}" y1="${30 + (i * 13) % 30}" x2="${26 + i * 24}" y2="${34 + (i * 13) % 30}"/>`).join("");
  const speck = Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 53) % 240}" cy="${(i * 29) % 100}" r="${0.5 + (i % 3) * 0.35}"/>`).join("");
  const vents = Array.from({ length: 8 }, (_, i) => `<line x1="${100 + i * 5}" y1="0" x2="${100 + i * 5}" y2="100"/>`).join("");
  const bolts = [[70, 40], [120, 38], [160, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`).join("");
  return `<svg class="skin" viewBox="0 0 240 100" aria-hidden="true"><defs>
    <linearGradient id="g${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${esc(a)}"/><stop offset=".6" stop-color="${esc(b)}"/><stop offset="1" stop-color="${esc(b)}"/></linearGradient>
    <linearGradient id="m${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b4bcc9"/><stop offset=".45" stop-color="#4b5260"/><stop offset="1" stop-color="#15181f"/></linearGradient>
    <linearGradient id="k${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454b57"/><stop offset="1" stop-color="#0d0f14"/></linearGradient>
    <linearGradient id="s${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    <clipPath id="c${n}">${P("body")}</clipPath><clipPath id="a${n}">${P("body")}${P("metal")}${P("grip")}</clipPath><clipPath id="vc${n}">${P("metal")}</clipPath><filter id="d${n}" x="-5%" y="-10%" width="110%" height="130%"><feDropShadow dx="0" dy="2.2" stdDeviation="2" flood-color="#000" flood-opacity=".55"/></filter></defs>
    <g filter="url(#d${n})" stroke="rgba(0,0,0,.65)" stroke-width=".9" stroke-linejoin="round"><g fill="url(#k${n})">${P("grip")}</g><g fill="url(#m${n})">${P("metal")}</g><g fill="url(#g${n})">${P("body")}</g></g>
    <g clip-path="url(#c${n})">${pat}<g stroke="#fff" stroke-opacity=".16" stroke-width=".8">${wear}</g></g>
    <g clip-path="url(#c${n})"><g fill="#fff" fill-opacity=".1">${speck}</g><path d="M0 0H240" stroke="#fff" stroke-opacity=".0"/></g>
    <g clip-path="url(#a${n})" fill="none"><g stroke="#000" stroke-opacity=".5" stroke-width=".7">${P("body").replace(/<path d="([^"]+)"\/>/g, '<path d="$1" transform="translate(0 1.2)"/>')}</g><g stroke="#fff" stroke-opacity=".38" stroke-width=".8">${P("body")}</g><g stroke="#fff" stroke-opacity=".25" stroke-width=".6">${P("metal")}</g></g>
    <g clip-path="url(#vc${n})" stroke="#000" stroke-opacity=".5" stroke-width=".6">${vents}</g>
    <g fill="#e8edf6" fill-opacity=".55">${bolts}</g>
    <g fill="rgba(0,0,0,.45)">${P("dark")}</g><g fill="rgba(255,255,255,.4)">${P("light")}</g>
    <g clip-path="url(#a${n})"><rect width="240" height="100" fill="url(#s${n})"/></g></svg>`;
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

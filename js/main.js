const SITE = { name: "buracsik.zilnic", tagline: "Știri și păreri, în fiecare zi." };

(function () {
  let s = null;
  try { s = localStorage.getItem("theme"); } catch (e) {}
  const dark = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = s || (dark ? "dark" : "light");
})();

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = (d) => new Date(d).toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" });
const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u.replace(/['"()\s]/g, (c) => encodeURIComponent(c)) : "");
const imgAttrs = (u) => { const x = safeUrl(u); return x ? `style="background-image:url('${esc(x)}')"` : ""; };
const imgClass = (u) => (safeUrl(u) ? "" : " noimg");
const readTime = (t) => Math.max(1, Math.ceil(String(t || "").split(/\s+/).length / 200));

async function api(path, opts = {}) {
  const r = await fetch("/api" + path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Eroare " + r.status);
  return data;
}
async function loadPosts() {
  const p = await api("/posts");
  return p.sort((a, b) => new Date(b.date) - new Date(a.date));
}

function renderBody(t) {
  return String(t || "").split(/\n{2,}/).map((b) => {
    b = b.trim();
    if (!b) return "";
    if (b.startsWith("## ")) return `<h2>${esc(b.slice(3))}</h2>`;
    if (b.startsWith("> ")) return `<blockquote>${esc(b.slice(2))}</blockquote>`;
    return `<p>${esc(b).replace(/\n/g, "<br>")}</p>`;
  }).join("");
}

function renderChrome(active, posts) {
  const link = (h, l) => `<a href="${h}" class="${active === l ? "active" : ""}">${l}</a>`;
  const ticker = posts && posts.length
    ? `<div class="ticker"><div class="ticker-track">${[0, 1, 2].map(() => posts.slice(0, 8).map((p) => `<span><b>${esc(p.category).toUpperCase()}</b>${esc(p.title)}</span>`).join("")).join("")}</div></div>`
    : "";
  document.getElementById("header").innerHTML = `${ticker}
  <header class="site"><div class="container nav">
    <a href="/" class="logo">buracsik<i>.</i>zilnic</a>
    <nav class="nav-links" id="navLinks">${link("/", "Acasă")}${link("/#stiri", "Știri")}${link("/about.html", "Despre")}</nav>
    <div class="nav-actions">
      <button class="icon-btn" id="themeBtn" aria-label="Schimbă tema">◐</button>
      <button class="icon-btn menu-btn" id="menuBtn" aria-label="Meniu">☰</button>
    </div></div></header>`;
  document.getElementById("footer").innerHTML = `
  <footer class="site"><div class="container foot">
    <div>© ${new Date().getFullYear()} ${SITE.name}. ${SITE.tagline}</div>
    <div class="foot-links"><a href="/">Acasă</a><a href="/about.html">Despre</a><a class="adm" href="/admin.html">Admin</a></div>
  </div></footer>`;
  document.getElementById("themeBtn").onclick = () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch (e) {}
  };
  document.getElementById("menuBtn").onclick = () => document.getElementById("navLinks").classList.toggle("open");
}

function reveal() {
  const els = document.querySelectorAll(".reveal:not(.in)");
  if (!("IntersectionObserver" in window)) return els.forEach((e) => e.classList.add("in"));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.1 });
  els.forEach((el) => io.observe(el));
}

function cardHTML(p) {
  return `<a class="card reveal" href="/post.html?id=${encodeURIComponent(p.id)}">
    <div class="img${imgClass(p.image)}" ${imgAttrs(p.image)}></div>
    <div class="c-body"><span class="cat">${esc(p.category)}</span><h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p>
    <div class="meta"><span>${fmtDate(p.date)}</span><span>·</span><span>${readTime(p.body)} min de citit</span></div></div></a>`;
}

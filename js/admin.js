const A = (p, o) => api("/admin" + p, o, "sf_admin");
let tab = "purchases";

async function enter(pass) {
  sessionStorage.setItem("sf_admin", pass);
  await A("/auth");
  $("#loginBox").hidden = true; $("#app").hidden = false; $("#logout").hidden = false;
  show();
}
$("#loginBtn").onclick = async () => { try { await enter($("#pw").value); } catch (e) { sessionStorage.removeItem("sf_admin"); toast(e.message, true); } };
$("#pw").onkeydown = (e) => { if (e.key === "Enter") $("#loginBtn").click(); };
$("#logout").onclick = () => { sessionStorage.removeItem("sf_admin"); location.reload(); };
try { const p = sessionStorage.getItem("sf_admin"); if (p) enter(p).catch(() => sessionStorage.removeItem("sf_admin")); } catch (e) {}

$("#tabs").onclick = (e) => {
  const b = e.target.closest("[data-t]"); if (!b) return;
  tab = b.dataset.t; $$("#tabs .chip").forEach((x) => x.classList.toggle("on", x === b)); show();
};
const show = () => ({ purchases, users, settings, news, leaderboard }[tab])();

async function purchases() {
  const [ov, list] = await Promise.all([A("/overview"), A("/purchases")]);
  const rows = list.map((p) => `<tr><td>${ago(p.date)}</td><td>${esc(p.username)}</td><td>${p.kind === "vip" ? "VIP" : p.kind === "crate" ? esc(p.caseId) + " crate" : shards(p.shards)}</td><td>${esc(p.price)}</td><td>${esc(p.method)}</td><td>${esc(p.ref)}</td>
    <td>${p.status === "pending" ? `<button class="btn sm" data-a="approve" data-id="${esc(p.id)}">Approve</button> <button class="btn sm danger" data-a="reject" data-id="${esc(p.id)}">Reject</button>` : `<span class="st ${p.status}">${p.status}</span>`}</td></tr>`).join("");
  $("#pane").innerHTML = `<div class="two" style="margin-bottom:18px"><div class="stat"><b>${ov.pending}</b>Pending requests</div><div class="stat"><b>${ov.users}</b>Players</div></div>
  <div class="panel scroll"><p class="muted" style="margin-bottom:10px">Check the money arrived in your PayPal or Paysafe before approving. Approving adds the Shards to the player.</p>
  ${list.length ? `<table class="tbl"><thead><tr><th>Date</th><th>Player</th><th>Shards</th><th>Price</th><th>Method</th><th>Reference</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">No requests yet.</p>'}</div>`;
}
$("#pane").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]"); if (b) {
    try { await A("/purchases/" + b.dataset.id, { method: "POST", body: { action: b.dataset.a } }); toast("Done"); purchases(); } catch (er) { toast(er.message, true); }
  }
  const g = e.target.closest("[data-grant]"); if (g) {
    const inp = $(`[data-amt="${g.dataset.grant}"]`); const amount = Number(inp.value);
    if (!amount) return toast("Enter an amount (negative removes).", true);
    try { const r = await A("/users/" + encodeURIComponent(g.dataset.grant), { method: "POST", body: { amount } }); toast(`New balance: ${fmt(r.balance)}`); users(); } catch (er) { toast(er.message, true); }
  }
  const gc = e.target.closest("[data-gcrate]"); if (gc) {
    const n = gc.dataset.gcrate, cid = $(`[data-cid="${n}"]`).value, count = Number($(`[data-cn="${n}"]`).value) || 1;
    try { const r = await A("/users/" + encodeURIComponent(n), { method: "POST", body: { crateId: cid, count } }); toast(`Crate sent. ${n} now has ${r.crates} unopened.`); users(); } catch (er) { toast(er.message, true); }
  }
  const gv = e.target.closest("[data-gvip]"); if (gv) {
    const n = gv.dataset.gvip, days = Number($(`[data-vd="${n}"]`).value);
    if (!days) return toast("Enter VIP days (negative removes).", true);
    try { await A("/users/" + encodeURIComponent(n), { method: "POST", body: { vipDays: days } }); toast("VIP updated"); users(); } catch (er) { toast(er.message, true); }
  }
  const d = e.target.closest("[data-del]"); if (d) {
    if (d.dataset.sure !== "1") { d.dataset.sure = "1"; d.textContent = "Sure?"; return; }
    try { await A("/users/" + encodeURIComponent(d.dataset.del), { method: "DELETE" }); toast("Player deleted"); users(); } catch (er) { toast(er.message, true); }
  }
  if (e.target.id === "save") saveSettings();
  if (e.target.id === "addPack") { const t = $("#packs"); t.insertAdjacentHTML("beforeend", packRow({ shards: 1000, price: "€5" })); }
  const rm = e.target.closest("[data-rm]"); if (rm) rm.closest(".packrow").remove();
});

let S_CRATES = null;
async function leaderboard() {
  const r = await A("/leaderboard"), q = r.top.filter((x) => x.qualified);
  const pz = (i) => ["1st", "2nd", "3rd"][i] + " place: " + (r.prizes[i] ?? 0) + " EUR";
  $("#pane").innerHTML = `<div class="panel"><h2>Weekly prize leaderboard</h2>
  <p class="muted">Players need at least <b>${fmt(r.min)}</b> Shards to qualify. The 3 qualified players with the most Shards win. Check this on 7 Jan 2027 at 00:00 (7 days after 1 Jan 2027, 00:00).</p>
  <h3 class="sub">Winners if it ended now</h3>
  ${q.length ? `<div class="scrollbox"><table class="tbl"><tr><th>Prize</th><th>Player</th><th>Shards</th></tr>${q.slice(0, 3).map((x, i) => `<tr><td>${pz(i)}</td><td><b>${esc(x.username)}</b></td><td>${fmt(x.balance)}</td></tr>`).join("")}</table></div>` : '<p class="muted">No player has reached the minimum yet.</p>'}
  <h3 class="sub">Top 50 by Shards</h3>
  <div class="scrollbox"><table class="tbl"><tr><th>#</th><th>Player</th><th>Shards</th><th>Skins</th><th>Qualified</th></tr>${r.top.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.username)}${x.vip ? " (VIP)" : ""}</td><td>${fmt(x.balance)}</td><td>${x.items}</td><td>${x.qualified ? "yes" : "no"}</td></tr>`).join("")}</table></div>
  <button class="btn alt sm" onclick="leaderboard()">Refresh</button></div>`;
}
async function users(q = "") {
  if (!S_CRATES) { try { S_CRATES = (await A("/settings")).crates.filter((c) => c.real); } catch (e) { S_CRATES = []; } }
  const list = await A("/users?q=" + encodeURIComponent(q));
  $("#pane").innerHTML = `<div class="panel"><div class="field"><label for="q">Search player</label><input id="q" value="${esc(q)}" placeholder="username"></div></div>
  <div class="panel scroll">${list.length ? `<table class="tbl"><thead><tr><th>Player</th><th>Shards</th><th>Skins</th><th>Opened</th><th>Joined</th><th>Add / remove Shards</th><th>Give premium crate</th><th>VIP (days)</th><th></th></tr></thead><tbody>
  ${list.map((u) => `<tr><td>${esc(u.username)}</td><td>${shards(u.balance)}</td><td>${u.items}</td><td>${u.stats?.opened ?? 0}</td><td>${ago(u.createdAt)}</td>
  <td><div class="row"><input style="width:110px" type="number" data-amt="${esc(u.username)}" placeholder="500"><button class="btn sm" data-grant="${esc(u.username)}">Apply</button></div></td>
  <td><div class="row"><select data-cid="${esc(u.username)}">${(S_CRATES || []).map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select><input style="width:60px" type="number" min="1" max="50" value="1" data-cn="${esc(u.username)}"><button class="btn sm" data-gcrate="${esc(u.username)}">Give</button></div><div class="muted">${u.crates || 0} unopened</div></td>
  <td><div class="row"><input style="width:80px" type="number" data-vd="${esc(u.username)}" placeholder="7"><button class="btn sm" data-gvip="${esc(u.username)}">Apply</button></div><div class="muted">${u.vipUntil > Date.now() ? "VIP until " + new Date(u.vipUntil).toLocaleDateString("en-GB") : "not VIP"}</div></td>
  <td><button class="btn sm danger" data-del="${esc(u.username)}">Delete</button></td></tr>`).join("")}</tbody></table>` : '<p class="muted">No players found.</p>'}</div>`;
  $("#q").onkeydown = (e) => { if (e.key === "Enter") users(e.target.value); };
}

const packRow = (p) => `<div class="row packrow" style="margin-bottom:8px"><input type="number" class="ps" style="width:140px" value="${esc(p.shards)}" aria-label="Shards"><input class="pp2" style="width:120px" value="${esc(p.price)}" aria-label="Price"><button class="btn sm danger" data-rm="1">Remove</button></div>`;
async function settings() {
  const s = await A("/settings");
  const pr = (c) => `<div class="row nowrap" style="margin-bottom:8px"><span style="flex:1;min-width:0">${esc(c.name)}</span><input class="cp" data-id="${esc(c.id)}" value="${esc(s.prices?.[c.id] ?? c.default)}" style="width:130px" aria-label="${esc(c.name)} price"><span class="muted" style="width:80px">${c.real ? "real money" : "Shards"}</span></div>`;
  $("#pane").innerHTML = `<div class="panel"><h2>Payments</h2>
    <div class="field"><label for="pp">PayPal link (https://paypal.me/yourname)</label><input id="pp" value="${esc(s.paypalLink)}" placeholder="https://paypal.me/..."></div>
    <div class="field"><label for="pa">Paysafe account (shown to players with a Copy button)</label><input id="pa" value="${esc(s.paysafeAccount || "")}" placeholder="your Paysafe account or email"></div>
    <div class="field"><label for="ps">Extra Paysafe instructions (optional)</label><textarea id="ps">${esc(s.paysafeInfo)}</textarea></div></div>
  <div class="panel"><h2>Crate prices</h2><p class="muted" style="margin-bottom:12px">Shard crates use a number. Premium crates use text, for example 2.99 lei. Skin values do not change.</p>${s.crates.map(pr).join("")}</div>
  <div class="panel"><h2>Shard packs</h2><div id="packs">${s.packs.map(packRow).join("")}</div><button class="btn sm alt" id="addPack">Add pack</button></div>
  <div class="panel"><h2>VIP subscription</h2>
    <label class="chk" style="margin-bottom:12px"><input type="checkbox" id="ve" ${s.vip.enabled ? "checked" : ""}> Subscription is on sale</label>
    <div class="two"><div class="field"><label for="vn">Name</label><input id="vn" value="${esc(s.vip.name)}"></div><div class="field"><label for="vp">Price text (e.g. 19.99 lei / week)</label><input id="vp" value="${esc(s.vip.price)}"></div></div>
    <div class="two"><div class="field"><label for="vd">Days of VIP per purchase</label><input id="vd" type="number" min="1" value="${esc(s.vip.days)}"></div><div class="field"><label for="vs">Daily Shards</label><input id="vs" type="number" min="0" value="${esc(s.vip.dailyShards)}"></div></div>
    <div class="two"><div class="field"><label for="vel">Daily Premium Elite crates</label><input id="vel" type="number" min="0" max="20" value="${esc(s.vip.dailyCrates?.elite ?? 0)}"></div><div class="field"><label for="vdi">Daily Premium Diamond crates</label><input id="vdi" type="number" min="0" max="20" value="${esc(s.vip.dailyCrates?.diamond ?? 0)}"></div></div>
    <p class="muted">One-time bonus: given once, with the first claim after each VIP purchase (not every day).</p>
    <div class="two"><div class="field"><label for="vos">One-time Shards</label><input id="vos" type="number" min="0" value="${esc(s.vip.onceShards ?? 0)}"></div><div class="field"><label for="voe">One-time Premium Elite crates</label><input id="voe" type="number" min="0" max="20" value="${esc(s.vip.onceCrates?.elite ?? 0)}"></div><div class="field"><label for="vod">One-time Premium Diamond crates</label><input id="vod" type="number" min="0" max="20" value="${esc(s.vip.onceCrates?.diamond ?? 0)}"></div></div>
    <div class="field"><label for="vx">Description shown to players</label><textarea id="vx" style="min-height:70px">${esc(s.vip.perks)}</textarea></div></div>
  <div class="panel"><h2>New players</h2><div class="field"><label for="sb">Free Shards for new accounts</label><input id="sb" type="number" value="${esc(s.startBalance)}"></div>
    <div class="two"><div class="field"><label for="rr">Referral: Shards for the code owner</label><input id="rr" type="number" min="0" value="${esc(s.refReferrer)}"></div><div class="field"><label for="re">Referral: Shards for the new player</label><input id="re" type="number" min="0" value="${esc(s.refReferee)}"></div></div>
    <div class="two"><div class="field"><label for="pm">Prize leaderboard: minimum Shards to qualify</label><input id="pm" type="number" min="0" value="${esc(s.prizeMin)}"></div><div class="field"><label>Prizes in EUR (1st / 2nd / 3rd)</label><div class="row"><input id="pz0" type="number" min="0" value="${esc(s.prizes[0])}"><input id="pz1" type="number" min="0" value="${esc(s.prizes[1])}"><input id="pz2" type="number" min="0" value="${esc(s.prizes[2])}"></div></div></div>
    <div class="field"><label for="rm">Max players per referral code</label><input id="rm" type="number" min="0" value="${esc(s.refMax)}"></div></div>
  <button class="btn" id="save">Save settings</button>`;
}
async function saveSettings() {
  const packs = $$(".packrow").map((r) => ({ shards: $(".ps", r).value, price: $(".pp2", r).value }));
  const prices = Object.fromEntries($$(".cp").map((i) => [i.dataset.id, i.value]));
  try {
    await A("/settings", { method: "PUT", body: { paypalLink: $("#pp").value, paysafeAccount: $("#pa").value, paysafeInfo: $("#ps").value, startBalance: $("#sb").value, refReferrer: $("#rr").value, refReferee: $("#re").value, refMax: $("#rm").value, prizeMin: $("#pm").value, prizes: [$("#pz0").value, $("#pz1").value, $("#pz2").value], packs, prices, vip: { enabled: $("#ve").checked, name: $("#vn").value, price: $("#vp").value, days: $("#vd").value, dailyShards: $("#vs").value, elite: $("#vel").value, diamond: $("#vdi").value, onceShards: $("#vos").value, onceElite: $("#voe").value, onceDiamond: $("#vod").value, perks: $("#vx").value } } });
    toast("Settings saved");
  } catch (e) { toast(e.message, true); }
}

async function news() {
  const n = await A("/news");
  const when = (t) => new Date(t).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  $("#pane").innerHTML = `<div class="two">
    <div class="panel"><h2>New announcement</h2>
      <div class="field"><label for="at">Title</label><input id="at" maxlength="120"></div>
      <div class="field"><label for="ax">Text</label><textarea id="ax" maxlength="1000"></textarea></div>
      <label class="chk" style="margin-bottom:12px"><input type="checkbox" id="ap"> Pin to the top</label>
      <button class="btn" id="addAnn">Publish announcement</button></div>
    <div class="panel"><h2>New event</h2>
      <div class="field"><label for="et">Title</label><input id="et" maxlength="120"></div>
      <div class="field"><label for="ex">Description</label><textarea id="ex" maxlength="1000" style="min-height:90px"></textarea></div>
      <div class="row nowrap"><div class="field" style="flex:1;min-width:0"><label for="es">Starts</label><input id="es" type="datetime-local"></div><div class="field" style="flex:1;min-width:0"><label for="ee">Ends</label><input id="ee" type="datetime-local"></div></div>
      <div class="field"><label for="er">Reward in Shards (optional, one claim per player)</label><input id="er" type="number" min="0" value="0"></div>
      <button class="btn" id="addEv">Create event</button></div></div>
  <div class="panel"><h2>Published</h2>
    ${n.announcements.map((x) => `<div class="li"><span><b>${esc(x.title)}</b> <span class="muted">announcement · ${when(x.date)}</span></span><button class="btn sm danger" data-nd="${esc(x.id)}">Delete</button></div>`).join("")}
    ${n.events.map((x) => `<div class="li"><span><b>${esc(x.title)}</b> <span class="muted">event · ${when(x.start)} to ${when(x.end)}${x.reward ? " · " + fmt(x.reward) + " Shards" : ""}</span></span><button class="btn sm danger" data-nd="${esc(x.id)}">Delete</button></div>`).join("")}
    ${n.announcements.length + n.events.length ? "" : '<p class="muted">Nothing published yet.</p>'}</div>`;
}
$("#pane").addEventListener("click", async (e) => {
  try {
    if (e.target.id === "addAnn") { await A("/news", { method: "POST", body: { type: "announcement", title: $("#at").value, text: $("#ax").value, pinned: $("#ap").checked } }); toast("Announcement published"); news(); }
    if (e.target.id === "addEv") {
      await A("/news", { method: "POST", body: { type: "event", title: $("#et").value, text: $("#ex").value, start: new Date($("#es").value).getTime(), end: new Date($("#ee").value).getTime(), reward: $("#er").value } });
      toast("Event created"); news();
    }
    const d = e.target.closest("[data-nd]");
    if (d) { await A("/news/" + d.dataset.nd, { method: "DELETE" }); toast("Deleted"); news(); }
  } catch (er) { toast(er.message, true); }
});

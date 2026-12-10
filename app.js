const TIERS = ["Iron","Bronze","Silver","Gold","Platinum","Emerald","Diamond","Master","Grandmaster","Challenger"];
const DIVS = ["IV","III","II","I"];
const APEX = 7; // Master+ δεν έχουν divisions
const KEY = "lolCalcState";
const $ = id => document.getElementById(id);

let S = { cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, history: [], glog: [] };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}

// Κάθε queue (solo/flex) έχει δικά του rank, στόχο, LP, W/L, ιστορικό και roster
const QUEUES = { solo: "Solo/Duo", flex: "Flex 5v5" };
const QFIELDS = ["cur", "tgt", "gain", "loss", "w", "l", "history", "glog", "start", "rw", "rl", "roster"];
if (!QUEUES[S.q]) S.q = "solo";
S.queues = S.queues || {};
function stash() { S.queues[S.q] = Object.fromEntries(QFIELDS.map(k => [k, S[k]])); }
const save = () => { stash(); localStorage.setItem(KEY, JSON.stringify(S)); };

// Συνολικά LP -> {tier, div, lp}
function fromTotal(t) {
  t = Math.max(0, Math.round(t));
  if (t >= APEX * 400) {
    const a = t - APEX * 400;
    return { tier: 7, div: 0, lp: a };
  }
  return { tier: Math.floor(t / 400), div: Math.floor((t % 400) / 100), lp: t % 100 };
}
function toTotal(tier, div, lp) {
  return tier >= APEX ? APEX * 400 + lp : tier * 400 + div * 100 + lp;
}
const label = t => {
  const r = fromTotal(t);
  return r.tier >= APEX ? `Master+ ${r.lp} LP` : `${TIERS[r.tier]} ${DIVS[r.div]} ${r.lp} LP`;
};

function fillSelects(prefix) {
  const t = $(prefix + "Tier");
  // Στο UI τα Master/GM/Challenger μπαίνουν ως ένα "Master+"
  TIERS.slice(0, APEX).forEach((n, i) => t.add(new Option(n, i)));
  t.add(new Option("Master+", APEX));
  const d = $(prefix + "Div");
  DIVS.forEach((n, i) => d.add(new Option(n, i)));
}
["cur", "tgt"].forEach(fillSelects);

function readInputs(prefix) {
  const tier = +$(prefix + "Tier").value;
  return toTotal(tier, +$(prefix + "Div").value, Math.max(0, +$(prefix + "Lp").value || 0));
}
function writeInputs(prefix, total) {
  const r = fromTotal(total);
  $(prefix + "Tier").value = r.tier;
  $(prefix + "Div").value = r.div;
  $(prefix + "Div").disabled = r.tier >= APEX;
  $(prefix + "Lp").value = r.lp;
}

function render() {
  writeInputs("cur", S.cur);
  writeInputs("tgt", S.tgt);
  $("gain").value = S.gain;
  $("lossLp").value = S.loss;
  $("w").textContent = S.w;
  $("l").textContent = S.l;
  $("curLabel").textContent = label(S.cur);
  $("tgtLabel").textContent = label(S.tgt);

  $("rw").value = S.rw || 0;
  $("rl").value = S.rl || 0;
  const rg = (S.rw || 0) + (S.rl || 0);
  $("rGames").textContent = rg ? `${rg} (${S.rw}W / ${S.rl}L)` : "-";
  $("rWr").textContent = rg ? Math.round(S.rw / rg * 100) + "%" : "-";
  const gap = (S.gain - S.loss) * 20; // MMR - rank, σε LP
  const n = (S.glog || []).filter(g => g.real).slice(-AVG_N).length;
  const spread = n ? Math.round(100 / Math.sqrt(n)) : 0; // λιγότερα δεδομένα = μεγαλύτερο εύρος
  $("mmr").textContent = label(Math.max(0, S.cur + gap)) + (spread ? ` (±${spread} LP)` : "");
  $("avgInfo").textContent = n ? `Μέσος όρος από τα τελευταία ${n} games με πραγματικά LP: +${S.gain} / −${S.loss}` : "Γράψε τα πραγματικά LP σε κάθε game για αυτόματο υπολογισμό LP/Win και LP/Loss.";
  const MMR_PER_WIN = 25;
  $("mmrWins").textContent = gap >= 0 ? "Ήδη ίσο/πάνω" : MMR_PER_WIN > S.gain ? Math.ceil(-gap / (MMR_PER_WIN - S.gain)) : "∞";

  if (S.start == null) S.start = S.cur;
  const span = S.tgt - S.start;
  const pct = span <= 0 ? 100 : Math.min(100, Math.max(0, (S.cur - S.start) / span * 100));
  $("bar").style.width = pct + "%";

  const remain = S.tgt - S.cur;
  $("remain").textContent = remain > 0 ? remain : "✔ Έφτασες!";
  $("winsOnly").textContent = remain <= 0 ? 0 : Math.ceil(remain / Math.max(1, S.gain));

  const rows = [];
  for (const wr of [40, 45, 50, 55, 60, 65, 70]) {
    const p = wr / 100;
    const net = p * S.gain - (1 - p) * S.loss;
    let games = "∞", wins = "∞", losses = "∞";
    if (remain <= 0) games = wins = losses = 0;
    else if (net > 0) {
      const g = Math.ceil(remain / net);
      games = g; wins = Math.round(g * p); losses = g - wins;
    }
    rows.push(`<tr><td>${wr}%</td><td>${net.toFixed(1)}</td><td>${games}</td><td style="color:var(--win)">${wins}</td><td style="color:var(--loss)">${losses}</td></tr>`);
  }
  $("tbl").innerHTML = rows.join("");
  save();
}

function onManualChange() {
  S.cur = readInputs("cur");
  S.tgt = readInputs("tgt");
  S.gain = Math.max(1, +$("gain").value || 1);
  S.loss = Math.max(1, +$("lossLp").value || 1);
  S.start = S.cur;
  render();
}
["curTier", "curDiv", "curLp", "tgtTier", "tgtDiv", "tgtLp", "gain", "lossLp"].forEach(id => $(id).addEventListener("change", onManualChange));

["rw", "rl"].forEach(id => $(id).addEventListener("change", () => {
  S.rw = Math.max(0, +$("rw").value || 0);
  S.rl = Math.max(0, +$("rl").value || 0);
  render();
}));

// LP/Win και LP/Loss = μέσος όρος των τελευταίων AVG_N games με πραγματικά LP
const AVG_N = 10;
function recalcAvg() {
  const real = (S.glog || []).filter(g => g.real);
  for (const [win, key] of [[true, "gain"], [false, "loss"]]) {
    const d = real.filter(g => g.win === win).slice(-AVG_N).map(g => g.d);
    if (d.length) S[key] = Math.max(1, Math.round(d.reduce((a, b) => a + b, 0) / d.length));
  }
}
function game(win, lp) {
  S.glog = S.glog || [];
  S.history.push({ cur: S.cur, w: S.w, l: S.l, n: S.glog.length });
  const real = lp != null && lp > 0;
  const d = real ? Math.round(lp) : win ? S.gain : S.loss;
  S.glog.push({ win, d, real });
  if (win) { S.w++; S.cur += d; } else { S.l++; S.cur = Math.max(0, S.cur - d); }
  if (real) recalcAvg();
  render();
}
function addGame(win) {
  const v = $("realLp").value;
  $("realLp").value = "";
  game(win, v === "" ? null : Math.abs(+v));
}
$("addWin").onclick = () => addGame(true);
$("addLoss").onclick = () => addGame(false);
$("undo").onclick = () => {
  const h = S.history.pop();
  if (h) { S.cur = h.cur; S.w = h.w; S.l = h.l; if (h.n != null) S.glog.length = h.n; recalcAvg(); render(); }
};
$("reset").onclick = () => { S.w = S.l = 0; S.history = []; S.start = S.cur; render(); };

render();

// ---- Roster ----
const LANES = [["top", "Top"], ["jungle", "Jungle"], ["mid", "Mid"], ["adc", "ADC"], ["support", "Support"]];
const MAX_PICKS = 3;
let CHAMPS = []; // {id, name} από champions/champions.json
const fixRoster = r => { r = r || {}; LANES.forEach(([k]) => r[k] = r[k] || []); return r; };
S.roster = fixRoster(S.roster);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const champName = id => (CHAMPS.find(c => c.id === id) || {}).name || id;
const pct = (w, l) => w + l ? Math.round(w / (w + l) * 100) + "%" : "-";

function renderRoster() {
  $("syncRank").checked = S.syncRank !== false;
  $("roster").innerHTML = LANES.map(([k, n]) => {
    const picks = S.roster[k];
    const tw = picks.reduce((a, p) => a + p.w, 0), tl = picks.reduce((a, p) => a + p.l, 0);
    const cards = picks.map((p, i) => `
      <div class="pick">
        <button class="x" data-a="rm" data-k="${k}" data-i="${i}" title="Αφαίρεση">✕</button>
        <img src="champions/img/${esc(p.id)}.png" data-id="${esc(p.id)}" alt="">
        <b>${esc(champName(p.id))}</b>
        <div class="wl">
          <label>Games <input type="number" min="0" value="${p.w + p.l}" data-f="g" data-k="${k}" data-i="${i}"></label>
          <label>WR % <input type="number" min="0" max="100" step="0.1" value="${p.w + p.l ? Math.round(p.w / (p.w + p.l) * 1000) / 10 : ""}" placeholder="%" data-f="wr" data-k="${k}" data-i="${i}"></label>
        </div>
        <div><span style="color:var(--win)">${p.w}W</span> / <span style="color:var(--loss)">${p.l}L</span> · <b>${pct(p.w, p.l)}</b></div>
        <div class="btns">
          <button class="win" data-a="w" data-k="${k}" data-i="${i}">+1 Win</button>
          <button class="loss" data-a="l" data-k="${k}" data-i="${i}">+1 Loss</button>
          <button class="ghost" data-a="u" data-k="${k}" data-i="${i}">Undo</button>
        </div>
      </div>`).join("");
    const add = picks.length < MAX_PICKS
      ? `<div class="addpick"><input list="champList" placeholder="Champion…" data-in="${k}"><button class="ghost" data-a="add" data-k="${k}">Πρόσθεσε</button></div>` : "";
    return `<div class="lane"><h3>${n} <small>${picks.length}/${MAX_PICKS} · ${tw}W / ${tl}L · ${pct(tw, tl)}</small></h3><div class="picks">${cards}</div>${add}</div>`;
  }).join("") + `<datalist id="champList">${CHAMPS.map(c => `<option value="${esc(c.name)}">`).join("")}</datalist>`;
}

$("roster").addEventListener("click", e => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const { a, k } = b.dataset, picks = S.roster[k], i = +b.dataset.i;
  if (a === "add") {
    const v = $("roster").querySelector(`input[data-in="${k}"]`).value.trim().toLowerCase();
    const c = CHAMPS.find(c => c.name.toLowerCase() === v || c.id.toLowerCase() === v);
    if (!c) return alert(CHAMPS.length ? "Δεν βρέθηκε champion" : "Η λίστα champions δεν φορτώθηκε (χρειάζεται internet ή champions/champions.json)");
    if (picks.some(p => p.id === c.id) || picks.length >= MAX_PICKS) return;
    picks.push({ id: c.id, w: 0, l: 0, log: "" });
  } else if (a === "rm") {
    if (!confirm(`Αφαίρεση ${champName(picks[i].id)};`)) return;
    picks.splice(i, 1);
  } else if (a === "w" || a === "l") {
    picks[i][a]++; picks[i].log += a;
    if (S.syncRank !== false) { game(a === "w"); renderRoster(); return; }
  } else if (a === "u") {
    const last = picks[i].log.slice(-1);
    if (!last) return;
    picks[i][last]--; picks[i].log = picks[i].log.slice(0, -1);
  }
  save(); renderRoster();
});
// Χειροκίνητα: βάζεις συνολικά games + winrate και υπολογίζονται τα wins/losses. Δεν αγγίζει το rank
$("roster").addEventListener("change", e => {
  if (!e.target.dataset.f) return;
  const card = e.target.closest(".pick");
  const g = Math.max(0, Math.floor(+card.querySelector('[data-f="g"]').value) || 0);
  const wrRaw = card.querySelector('[data-f="wr"]').value;
  if (g && wrRaw === "") return;
  const wr = Math.min(100, Math.max(0, +wrRaw || 0));
  const p = S.roster[e.target.dataset.k][+e.target.dataset.i];
  p.w = Math.round(g * wr / 100);
  p.l = g - p.w;
  p.log = "";
  save(); renderRoster();
});
$("syncRank").addEventListener("change", e => { S.syncRank = e.target.checked; save(); });

// Αν λείπουν τα τοπικά αρχεία, παίρνουμε λίστα/εικόνες απευθείας από το Data Dragon της Riot (χωρίς key)
const DD = "https://ddragon.leagueoflegends.com";
let DD_VER = null;
$("roster").addEventListener("error", e => {
  const img = e.target;
  if (img.tagName !== "IMG" || img.dataset.dd) return;
  img.dataset.dd = 1;
  if (DD_VER) img.src = `${DD}/cdn/${DD_VER}/img/champion/${img.dataset.id}.png`;
  else img.style.visibility = "hidden";
}, true);

(async () => {
  try { DD_VER = (await (await fetch(`${DD}/api/versions.json`)).json())[0]; } catch {}
  try { const r = await fetch("champions/champions.json"); if (r.ok) CHAMPS = await r.json(); } catch {}
  if (!CHAMPS.length && DD_VER) {
    try {
      const d = (await (await fetch(`${DD}/cdn/${DD_VER}/data/en_US/champion.json`)).json()).data;
      CHAMPS = Object.values(d).map(c => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));
    } catch {}
  }
  renderRoster();
})();
renderRoster();

// ---- Queue switch ----
$("queue").value = S.q;
$("queue").addEventListener("change", e => {
  stash();
  S.q = e.target.value;
  const d = { cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, history: [], glog: [], start: null, rw: 0, rl: 0, roster: null };
  Object.assign(S, d, S.queues[S.q] || {});
  S.roster = fixRoster(S.roster);
  render(); renderRoster();
});

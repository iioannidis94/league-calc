const $ = id => document.getElementById(id);
const DEFAULT_S = () => ({ cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, dodges: 0, net: 0, shield: 0, sessions: [], landing: 50, history: [], glog: [] });

// Κάθε queue (solo/flex) έχει δικά του rank, στόχο, LP, W/L, ιστορικό και roster
const QUEUE_LABELS = { solo: "Solo/Duo", flex: "Flex 5v5" };
const QFIELDS = ["cur", "tgt", "gain", "loss", "w", "l", "dodges", "net", "shield", "sessions", "history", "glog", "start", "rw", "rl", "roster", "lpSrc"];

// Το ενεργό account (lolSummonerAccounts) ορίζει με ποιο κλειδί αποθηκεύεται το calc state εδώ
let KEY = calcKey();
let S = DEFAULT_S();
function stash() { S.queues[S.q] = Object.fromEntries(QFIELDS.map(k => [k, S[k]])); }
const save = () => { stash(); localStorage.setItem(KEY, JSON.stringify(S)); };

// LP/Win και LP/Loss από τα πρόσφατα games του import (μόνο για όσες πλευρές βρέθηκαν LP)
function seedLp(dst, lp) {
  if (!lp) return;
  if (lp.gain != null) dst.gain = lp.gain;
  if (lp.loss != null) dst.loss = lp.loss;
  dst.lpSrc = { nw: lp.nw, nl: lp.nl };
}

// Αν το import (Ctrl+U paste εδώ) βρήκε rank/LP και W/L για το ενεργό account/queue και δεν υπάρχει ακόμα αποθηκευμένο calc state,
// τα μεταφέρει αυτόματα εδώ (χωρίς να πειράξει state που έχεις ήδη επεξεργαστεί χειροκίνητα).
function seedFromProfile() {
  if (DB.active === "manual" || S.queues[S.q]) return;
  const r = acc().profile?.ranked?.[S.q];
  if (!r) return;
  if (r.cur != null) { S.cur = r.cur; S.start = r.cur; S.tgt = Math.min(r.cur + 400, 9 * 400); }
  if (r.w != null) { S.rw = r.w; S.rl = r.l || 0; }
  seedLp(S, acc().profile?.lp?.[S.q]);
}

// Φορτώνει το calc state του ενεργού account για το τρέχον queue (αρχικό load και κάθε αλλαγή account)
function loadAccountState() {
  KEY = calcKey();
  S = DEFAULT_S();
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
  if (!QUEUE_LABELS[S.q]) S.q = "solo";
  S.queues = S.queues || {};
  seedFromProfile();
}
loadAccountState();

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
  $("coef").value = S.coef || 20; $("mpw").value = S.mpw || 25;
  $("shield").value = S.shield || 0;
  $("landing").value = S.landing ?? 50;
  $("dodges").textContent = S.dodges || 0;
  $("curLabel").textContent = label(S.cur);
  $("tgtLabel").textContent = label(S.tgt);

  $("rw").value = S.rw || 0;
  $("rl").value = S.rl || 0;
  const rg = (S.rw || 0) + (S.rl || 0);
  $("rGames").textContent = rg ? `${rg} (${S.rw}W / ${S.rl}L)` : "-";
  $("rWr").textContent = rg ? Math.round(S.rw / rg * 100) + "%" : "-";
  const coef = S.coef || 20, mpw = S.mpw || 25;
  const gap = (S.gain - S.loss) * coef; // MMR - rank, σε LP
  const n = (S.glog || []).filter(g => g.real).slice(-AVG_N).length;
  const spread = n ? Math.round(100 / Math.sqrt(n)) : 0; // λιγότερα δεδομένα = μεγαλύτερο εύρος
  $("mmr").textContent = label(Math.max(0, S.cur + gap)) + (spread ? ` (±${spread} LP)` : "");
  $("mmrRange").textContent = spread ? `Εύρος διαφοράς MMR − rank: ${gap - spread >= 0 ? "+" : "−"}${Math.abs(gap - spread)} έως ${gap + spread >= 0 ? "+" : "−"}${Math.abs(gap + spread)} LP` : "";
  const src = S.lpSrc;
  $("avgInfo").textContent = src ? `Από το import: μέσος όρος ${src.nw} wins και ${src.nl} losses με LP στα πρόσφατα games → +${S.gain} / −${S.loss}`
    : n ? `Μέσος όρος από τα τελευταία ${n} games με πραγματικά LP: +${S.gain} / −${S.loss}`
    : "Γράψε τα πραγματικά LP σε κάθε game για αυτόματο υπολογισμό LP/Win και LP/Loss.";
  $("mmrWins").textContent = gap >= 0 ? "Ήδη ίσο/πάνω" : mpw > S.gain ? Math.ceil(-gap / (mpw - S.gain)) : "∞";

  if (S.start == null) S.start = S.cur;
  const span = S.tgt - S.start;
  const pct = span <= 0 ? 100 : Math.min(100, Math.max(0, (S.cur - S.start) / span * 100));
  $("bar").style.width = pct + "%";
  const net = S.net || 0, nc = net < 0 ? "var(--loss)" : "var(--win)";
  $("bar").style.background = net === 0 ? "" : nc;
  $("net").textContent = (net > 0 ? "+" : net < 0 ? "−" : "") + Math.abs(net) + " LP";
  $("net").style.color = net === 0 ? "" : nc;
  $("netInfo").textContent = net > 0 ? `${net} LP πάνω από την αρχή του session` : net < 0 ? `${-net} LP κάτω από την αρχή του session` : "Στα ίδια LP με την αρχή του session";
  $("netInfo").style.color = net === 0 ? "" : nc;

  const remain = S.tgt - S.cur;
  $("targetWarn").textContent = S.tgt <= S.cur ? "Ο στόχος είναι ίσος ή χαμηλότερα από το τωρινό rank." : "";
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
  renderExtras(remain);
  save();
}

function onManualChange() {
  S.cur = readInputs("cur");
  S.tgt = readInputs("tgt");
  const g = Math.max(1, +$("gain").value || 1), l = Math.max(1, +$("lossLp").value || 1);
  if (g !== S.gain || l !== S.loss) S.lpSrc = null; // χειροκίνητη αλλαγή: δεν είναι πια από το import
  S.gain = g;
  S.loss = l;
  S.start = S.cur;
  render();
}
$("shield").addEventListener("change", () => { S.shield = Math.max(0, Math.floor(+$("shield").value) || 0); render(); });
$("landing").addEventListener("change", () => { S.landing = Math.min(99, Math.max(0, Math.floor(+$("landing").value) || 0)); render(); });
["curTier", "curDiv", "curLp", "tgtTier", "tgtDiv", "tgtLp", "gain", "lossLp"].forEach(id => $(id).addEventListener("change", onManualChange));

["coef", "mpw"].forEach(id => $(id).addEventListener("change", () => {
  S[id] = Math.max(1, +$(id).value || 1);
  render();
}));
["rw", "rl"].forEach(id => $(id).addEventListener("change", () => {
  S.rw = Math.max(0, +$("rw").value || 0);
  S.rl = Math.max(0, +$("rl").value || 0);
  render();
}));

// LP/Win και LP/Loss = μέσος όρος των τελευταίων AVG_N games με πραγματικά LP
const AVG_N = 10;
const DODGE_LP = 5;
function recalcAvg() {
  const real = (S.glog || []).filter(g => g.real);
  for (const [win, key] of [[true, "gain"], [false, "loss"]]) {
    const d = real.filter(g => g.win === win).slice(-AVG_N).map(g => g.d);
    if (d.length) S[key] = Math.max(1, Math.round(d.reduce((a, b) => a + b, 0) / d.length));
  }
}
function game(win, lp) {
  S.glog = S.glog || [];
  S.history.push({ cur: S.cur, w: S.w, l: S.l, d: S.dodges || 0, s: S.net || 0, sh: S.shield || 0, n: S.glog.length });
  const real = lp != null && lp > 0;
  const d = real ? Math.round(lp) : win ? S.gain : S.loss;
  S.glog.push({ win, d, real });
  const before = S.cur;
  if (win) { S.w++; S.cur += d; } else { S.l++; S.cur = applyLoss(S.cur, d, S.shield, S.landing ?? 50); }
  S.shield = nextShield(before, S.cur, S.shield || 0);
  S.glog[S.glog.length - 1].cur = S.cur;
  S.net = (S.net || 0) + S.cur - before;
  if (real) { S.lpSrc = null; recalcAvg(); }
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
  if (h) { S.cur = h.cur; S.w = h.w; S.l = h.l; S.dodges = h.d || 0; S.net = h.s || 0; S.shield = h.sh || 0; if (h.n != null) S.glog.length = h.n; if (!S.lpSrc) recalcAvg(); render(); }
};
$("dodge").onclick = () => {
  S.history.push({ cur: S.cur, w: S.w, l: S.l, d: S.dodges || 0, s: S.net || 0, sh: S.shield || 0, n: (S.glog || []).length });
  S.dodges = (S.dodges || 0) + 1;
  const before = S.cur;
  S.cur = applyLoss(S.cur, DODGE_LP, S.shield, S.landing ?? 50);
  S.net = (S.net || 0) + S.cur - before;
  render();
};
$("reset").onclick = () => {
  if (S.w + S.l + (S.dodges || 0) > 0) {
    S.sessions = S.sessions || [];
    S.sessions.push({ date: new Date().toISOString(), w: S.w, l: S.l, dodges: S.dodges || 0, net: S.net || 0, cur: S.cur });
  }
  S.w = S.l = S.dodges = S.net = 0; S.history = []; S.start = S.cur; render(); };

if (S.sim) { $("simWr").value = S.sim.wr || ""; $("simX").value = S.sim.x || 3; $("simY").value = S.sim.y || 5; $("simN").value = S.sim.n || 20; $("goalDate").value = S.sim.date || ""; }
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
  const d = { cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, dodges: 0, net: 0, shield: 0, sessions: [], history: [], glog: [], start: null, rw: 0, rl: 0, roster: null, lpSrc: null };
  Object.assign(S, d, S.queues[S.q] || {});
  seedFromProfile();
  S.roster = fixRoster(S.roster);
  render(); renderRoster(); renderAnalysis();
});

// ---- Account switch (import paste πιο κάτω): αλλάζει ποιο calc state (lolCalcState[:id]) διαβάζεται/γράφεται ----
function onAccountSwitch() {
  save();
  loadAccountState();
  S.roster = fixRoster(S.roster);
  $("delAcct").disabled = Object.keys(DB.accounts).length < 2;
  render(); renderRoster(); renderAnalysis();
}
if ($("acctSel")) {
  fillAccountSelect($("acctSel"), onAccountSwitch);
  $("delAcct").disabled = Object.keys(DB.accounts).length < 2;
}
$("delAcct").onclick = () => {
  if (Object.keys(DB.accounts).length < 2 || !confirm(`Διαγραφή του account «${acc().label}»;`)) return;
  const id = DB.active;
  delete DB.accounts[id];
  localStorage.removeItem(`lolCalcState:${id}`);
  DB.active = Object.keys(DB.accounts)[0];
  saveAccounts();
  fillAccountSelect($("acctSel"), onAccountSwitch);
  onAccountSwitch();
};

// ---- Import από leagueofgraphs (Ctrl+U): ενημερώνει rank/LP + W/L και στα δύο queues, μαζί με την ανάλυση ----
function applyProfileToQueues(p) {
  const defaults = () => ({ cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, dodges: 0, net: 0, shield: 0, sessions: [], history: [], glog: [], start: null, rw: 0, rl: 0, roster: null, lpSrc: null });
  const seed = (dst, r) => {
    if (!r) return;
    if (r.cur != null) { dst.cur = r.cur; dst.start = r.cur; dst.tgt = Math.min(r.cur + 400, 9 * 400); }
    if (r.w != null) { dst.rw = r.w; dst.rl = r.l || 0; }
  };
  ["solo", "flex"].forEach(q => {
    const r = p.ranked[q], lp = p.lp?.[q];
    if (q === S.q) { seed(S, r); seedLp(S, lp); }
    else {
      const d = Object.assign(defaults(), S.queues[q] || {});
      seed(d, r);
      seedLp(d, lp);
      S.queues[q] = d;
    }
  });
}
$("parseHtml").onclick = () => {
  const st = $("importStatus");
  try {
    const p = parseProfile($("pasteHtml").value);
    if (!p.name && !Object.keys(p.queues).length) throw new Error("δεν βρέθηκαν στοιχεία· δεν επικόλλησες το source ή άλλαξε η σελίδα");
    upsertAccount(p);
    loadAccountState();
    applyProfileToQueues(p);
    S.roster = fixRoster(S.roster);
    save();
    fillAccountSelect($("acctSel"), onAccountSwitch);
    $("delAcct").disabled = Object.keys(DB.accounts).length < 2;
    render(); renderRoster(); renderAnalysis();
    $("pasteHtml").value = "";
    const lpTxt = x => x ? `, LP/game ${x.gain != null ? "+" + x.gain : "-"} / ${x.loss != null ? "−" + x.loss : "-"}` : "";
    const fmt = r => r.cur != null ? `${label(r.cur)}${r.w != null ? ` (${r.w}W/${r.l}L)` : ""}` : (r.w != null ? `${r.w}W/${r.l}L` : "-");
    st.innerHTML = `<small style='color:var(--win)'>Αποθηκεύτηκε: ${acc().label}. Solo/Duo: ${fmt(p.ranked.solo)}${lpTxt(p.lp?.solo)} · Flex: ${fmt(p.ranked.flex)}${lpTxt(p.lp?.flex)}. Η ανάλυση champions/lanes ενημερώθηκε.</small>`;
  } catch (e) { st.innerHTML = `<small style='color:var(--loss)'>Αποτυχία (${e.message}).</small>`; }
};

// ---- Ανάλυση champions/lanes (από το import) ----
const MIN_PICK_GAMES = 10;
const wrColor = wr => (wr >= 0.5 ? "var(--win)" : "var(--loss)");
const wrPct = x => (x * 100).toFixed(1) + "%";
const kdaTxt = k => (k ? `${k.k} / ${k.d} / ${k.a}` : "-");
let anSortKey = "wr", anSortDir = -1;
const AN_SORTS = { name: c => c.name.toLowerCase(), games: c => c.games, wr: c => c.wr, kda: c => c.kdaRatio };

function renderAnalysis() {
  const q = queueData(S.q), box = $("analysis");
  if (!q) {
    box.innerHTML = "<p><small>Επικόλλησε το source ενός προφίλ παραπάνω για να δεις καλύτερα/χειρότερα picks, lanes ανά games/winrate και πρόσφατα games.</small></p>";
    return;
  }
  const champs = q.champions.slice().sort((a, b) => {
    const x = AN_SORTS[anSortKey](a), y = AN_SORTS[anSortKey](b);
    return (x > y ? 1 : x < y ? -1 : b.games - a.games) * anSortDir;
  });
  const pool = q.champions.filter(c => c.games >= MIN_PICK_GAMES);
  const byWr = pool.slice().sort((a, b) => b.wr - a.wr);
  const pick = list => list.length ? list.map(c => `${esc(c.name)} ${wrPct(c.wr)} (${c.games}g)`).join(", ") : "-";
  const rec = acc().profile.matches.filter(m => m.result !== "remake");
  const recW = rec.filter(m => m.result === "win").length;
  const head = (k, t) => `<th data-sort="${k}" style="cursor:pointer">${t}${anSortKey === k ? (anSortDir < 0 ? " ▼" : " ▲") : ""}</th>`;

  box.innerHTML = `
    <div class="grid">
      <div class="stat"><span>Games / Winrate (${S.q === "solo" ? "Solo/Duo" : "Flex"})</span><div class="big">${q.games} · ${q.wr == null ? "-" : wrPct(q.wr)}</div></div>
      <div class="stat"><span>Μέσο KDA</span><div class="big">${kdaTxt(q.kda)}</div></div>
      <div class="stat"><span>CS/min (τελευταία games)</span><div class="big">${acc().profile.csMin == null ? "-" : acc().profile.csMin.toFixed(1)}</div></div>
      <div class="stat"><span>Τελευταία ${rec.length} games</span><div class="big">${recW}W / ${rec.length - recW}L</div></div>
    </div>
    <p><b style="color:var(--win)">Καλύτερα picks</b> (≥${MIN_PICK_GAMES} games): ${pick(byWr.slice(0, 3))}<br>
       <b style="color:var(--loss)">Χειρότερα picks</b>: ${pick(byWr.slice(Math.max(3, byWr.length - 3)).reverse())}</p>
    <table><thead><tr>${head("name", "Champion")}${head("games", "Games")}<th>W / L</th>${head("wr", "Winrate")}${head("kda", "KDA")}</tr></thead>
    <tbody>${champs.map(c => `<tr><td>${esc(c.name)}</td><td>${c.games}</td><td>${c.wins} / ${c.losses}</td><td style="color:${wrColor(c.wr)};font-weight:600">${wrPct(c.wr)}</td><td>${kdaTxt(c.kda)} (${c.kdaRatio.toFixed(2)})</td></tr>`).join("")}</tbody></table>
    <h3>Lanes (ρόλοι) ανά games/winrate</h3>
    <table><thead><tr><th>Lane</th><th>Games</th><th>W / L</th><th>Winrate</th></tr></thead>
    <tbody>${q.roles.map(r => `<tr><td>${esc(r.role)}</td><td>${r.games}</td><td>${r.wins} / ${r.losses}</td><td style="color:${wrColor(r.wr)};font-weight:600">${wrPct(r.wr)}</td></tr>`).join("")}</tbody></table>
    <h3>Πρόσφατα games</h3>
    <table><thead><tr><th>Champion</th><th>Αποτέλεσμα</th><th>Queue</th><th>KDA</th><th>CS/min</th><th>LP</th></tr></thead>
    <tbody>${acc().profile.matches.map(m => `<tr><td>${esc(m.champion)}</td><td style="color:${m.result === "win" ? "var(--win)" : m.result === "loss" ? "var(--loss)" : "var(--mut)"}">${{ win: "Νίκη", loss: "Ήττα", remake: "Remake" }[m.result]}</td><td>${esc(m.queue)}</td><td>${kdaTxt(m.kda)}</td><td>${m.csMin ?? "-"}</td><td>${m.lp ?? "-"}</td></tr>`).join("")}</tbody></table>`;
  box.querySelectorAll("th[data-sort]").forEach(th => th.onclick = () => {
    const k = th.dataset.sort;
    anSortDir = anSortKey === k ? -anSortDir : k === "name" ? 1 : -1;
    anSortKey = k;
    renderAnalysis();
  });
}
renderAnalysis();

// ---- Streaks / tilt ----
function renderStreak() {
  const g = (S.glog || []).map(x => x.win);
  let n = 0;
  for (let i = g.length - 1; i >= 0 && g[i] === g[g.length - 1]; i--) n++;
  const tiltN = Math.max(1, S.tiltN || 3);
  const el = $("streak");
  if (!g.length) { el.textContent = "-"; el.style.color = ""; $("tilt").textContent = ""; return; }
  const win = g[g.length - 1];
  el.textContent = `${n} ${win ? (n > 1 ? "Wins" : "Win") : (n > 1 ? "Losses" : "Loss")} στη σειρά`;
  el.style.color = win ? "var(--win)" : "var(--loss)";
  $("tiltN").value = tiltN;
  $("tilt").textContent = !win && n >= tiltN ? `⚠ ${n} losses στη σειρά. Κάνε διάλειμμα.` : "";
}
$("tiltN").addEventListener("change", () => { S.tiltN = Math.max(1, Math.floor(+$("tiltN").value) || 3); renderStreak(); save(); });

// ---- Προσομοίωση ----
// Πιθανότητα να φτάσεις τον στόχο (ανά οποιοδήποτε σημείο) μέσα σε n games: Monte Carlo με σταθερά gain/loss
function reachProb(cur, tgt, wr, n, runs = 3000) {
  let hit = 0;
  for (let r = 0; r < runs; r++) {
    let c = cur, sh = S.shield || 0;
    for (let i = 0; i < n && c < tgt; i++) {
      const b = c;
      c = Math.random() < wr ? c + S.gain : applyLoss(c, S.loss, sh, S.landing ?? 50);
      sh = nextShield(b, c, sh);
    }
    if (c >= tgt) hit++;
  }
  return hit / runs;
}
function simWr() {
  const v = $("simWr").value;
  if (v !== "") return Math.min(100, Math.max(0, +v)) / 100;
  const g = (S.rw || 0) + (S.rl || 0);
  return g ? S.rw / g : 0.5;
}
function renderSim() {
  const wr = simWr(), remain = S.tgt - S.cur;
  $("simWr").placeholder = Math.round(wr * 1000) / 10;
  const net = wr * S.gain - (1 - wr) * S.loss;
  const X = Math.max(0, Math.floor(+$("simX").value) || 0), Y = Math.max(X, Math.floor(+$("simY").value) || 0);
  let cur = S.cur;
  cur = Math.max(0, cur + X * S.gain - (Y - X) * S.loss);
  $("simResult").textContent = `Αν κερδίσεις ${X} από τα ${Y}: ${label(cur)} (${cur - S.cur >= 0 ? "+" : "−"}${Math.abs(cur - S.cur)} LP)`;
  const N = Math.max(1, Math.floor(+$("simN").value) || 1);
  $("simProb").textContent = remain <= 0 ? "100%" : Math.round(reachProb(S.cur, S.tgt, wr, N) * 100) + "%";
  const days = $("goalDate").value ? Math.ceil((new Date($("goalDate").value) - new Date(new Date().toDateString())) / 864e5) : 0;
  const need = remain <= 0 ? 0 : net > 0 ? Math.ceil(remain / net) : null;
  $("goalInfo").textContent = need == null ? "Με αυτό το winrate δεν φτάνεις τον στόχο (LP/game ≤ 0)."
    : need === 0 ? "Έχεις ήδη φτάσει τον στόχο."
    : `Χρειάζονται περίπου ${need} games` + (days > 0 ? ` → ${(need / days).toFixed(1)} games/μέρα για ${days} μέρες.` : days === 0 && $("goalDate").value ? " (η ημερομηνία είναι σήμερα ή πέρασε)." : ".");
}
["simWr", "simX", "simY", "simN", "goalDate"].forEach(id => $(id).addEventListener("change", () => {
  S.sim = { wr: $("simWr").value, x: $("simX").value, y: $("simY").value, n: $("simN").value, date: $("goalDate").value };
  renderSim(); save();
}));

// ---- Γράφημα LP ----
function drawLine(c, pts) {
  const ctx = c.getContext("2d");
  const w = c.width = c.clientWidth || 600, h = c.height = 180;
  ctx.clearRect(0, 0, w, h);
  const vals = pts.map(p => p.v), lo = Math.min(...vals), hi = Math.max(...vals), pad = 24;
  const X = i => pts.length === 1 ? w / 2 : pad + i * (w - 2 * pad) / (pts.length - 1);
  const Yp = v => hi === lo ? h / 2 : h - pad - (v - lo) / (hi - lo) * (h - 2 * pad);
  ctx.strokeStyle = "#c8aa6e"; ctx.fillStyle = "#e8ecf5"; ctx.font = "11px system-ui"; ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(X(i), Yp(p.v)) : ctx.moveTo(X(i), Yp(p.v)));
  ctx.stroke();
  pts.forEach((p, i) => {
    ctx.beginPath(); ctx.arc(X(i), Yp(p.v), 3, 0, 7); ctx.fill();
    if (pts.length <= 12) ctx.fillText(p.d, X(i) - 12, h - 6);
  });
  ctx.fillText(label(hi), 4, 12);
  if (hi !== lo) ctx.fillText(label(lo), 4, h - 16);
}
function renderChart() {
  const pts = (S.sessions || []).map(x => ({ v: x.cur, d: x.date.slice(5, 10) }));
  pts.push({ v: S.cur, d: "τώρα" });
  drawLine($("chart"), pts);
  // Ανά game στο τρέχον session (μόνο games που έχουν καταγραφεί με rank)
  const g = (S.glog || []).filter(x => x.cur != null);
  const start = S.cur - (S.net || 0);
  drawLine($("chartGames"), [{ v: start, d: "αρχή" }, ...g.map((x, i) => ({ v: x.cur, d: String(i + 1) }))]);
}
function renderSessions() {
  const rows = (S.sessions || []).slice().reverse().slice(0, 10).map(x =>
    `<tr><td>${x.date.slice(0, 10)}</td><td style="color:var(--win)">${x.w}W</td><td style="color:var(--loss)">${x.l}L</td><td>${x.dodges || 0}</td><td style="color:${x.net < 0 ? "var(--loss)" : "var(--win)"}">${x.net > 0 ? "+" : ""}${x.net}</td><td>${label(x.cur)}</td></tr>`);
  $("sessions").innerHTML = rows.join("") || "<tr><td colspan='6'><small>Δεν υπάρχουν ακόμα sessions. Αποθηκεύονται όταν πατάς Reset session.</small></td></tr>";
}
function renderExtras(remain) {
  renderStreak(); renderSim(); renderSessions(); renderChart();
}

// ---- Export / Import ----
$("export").onclick = () => {
  save();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([localStorage.getItem(KEY)], { type: "application/json" }));
  a.download = `lol-calc-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};
$("import").addEventListener("change", async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (typeof d !== "object" || d === null || !("cur" in d || "queues" in d)) throw new Error("bad");
    if (!confirm("Αντικατάσταση των τωρινών δεδομένων;")) return;
    localStorage.setItem(KEY, JSON.stringify(d));
    location.reload();
  } catch { alert("Μη έγκυρο αρχείο JSON"); }
});

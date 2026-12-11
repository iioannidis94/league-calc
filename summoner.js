const MMR_PER_WIN = 25;
const KEY = "lolSummonerAccounts", OLD_KEY = "lolSummonerState";
const newState = () => ({ url: "", queue: "solo", cur: 0, tgt: 0, w: 0, l: 0, gain: 20, loss: 18, wrSrc: "ranked" });
const DB = { active: "", accounts: {} };
try { Object.assign(DB, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
if (!Object.keys(DB.accounts).length) {
  let old = {};
  try { old = JSON.parse(localStorage.getItem(OLD_KEY)) || {}; } catch {}
  DB.accounts.manual = { id: "manual", label: "Χειροκίνητο", state: Object.assign(newState(), old), profile: null };
  DB.active = "manual";
}
if (!DB.accounts[DB.active]) DB.active = Object.keys(DB.accounts)[0];
const acc = () => DB.accounts[DB.active];
let S = Object.assign(newState(), acc().state);
acc().state = S;
const $ = id => document.getElementById(id);
const QMAP = { solo: "soloqueue", flex: "flex" };

["cur", "tgt"].forEach(p => {
  TIERS.slice(0, APEX).forEach((n, i) => $(p + "Tier").add(new Option(n, i)));
  $(p + "Tier").add(new Option("Master+", APEX));
  DIVS.forEach((n, i) => $(p + "Div").add(new Option(n, i)));
});

const readTotal = p => toTotal(+$(p + "Tier").value, +$(p + "Div").value, Math.max(0, +$(p + "Lp").value || 0));
function writeTotal(p, total) {
  const r = fromTotal(total);
  $(p + "Tier").value = r.tier;
  $(p + "Div").value = r.div;
  $(p + "Div").disabled = r.tier >= APEX;
  $(p + "Lp").value = r.lp;
}

const remainLp = () => S.tgt - S.cur;
function need(p) {
  const remain = remainLp();
  const net = p * S.gain - (1 - p) * S.loss;
  if (remain <= 0) return { net, games: 0, wins: 0, losses: 0 };
  if (net <= 0) return { net };
  const games = Math.ceil(remain / net), wins = Math.round(games * p);
  return { net, games, wins, losses: games - wins };
}

// Πραγματικό win rate για τις προβλέψεις: συνολικό ranked ή επιλεγμένος champion/ρόλος
function queueData() { return acc().profile?.queues?.[QMAP[S.queue]] || null; }
function realWr() {
  const g = S.w + S.l, base = { wr: g ? S.w / g : 0.5, label: "συνολικό ranked", games: g };
  const q = queueData(), [kind, name] = (S.wrSrc || "ranked").split(/:(.*)/s);
  const list = kind === "c" ? q?.champions : kind === "r" ? q?.roles : null;
  const it = list?.find(x => (x.name || x.role) === name);
  return it && it.games ? { wr: it.wr, label: name, games: it.games } : base;
}

function render() {
  writeTotal("cur", S.cur);
  writeTotal("tgt", S.tgt);
  $("w").value = S.w; $("l").value = S.l;
  $("gain").value = S.gain; $("lossLp").value = S.loss;
  $("url").value = S.url; $("queue").value = S.queue;

  const g = S.w + S.l;
  const src = realWr(), wr = src.wr;
  $("curLabel").textContent = label(S.cur);
  $("tgtLabel").textContent = label(S.tgt);
  $("games").textContent = g ? `${g} (${S.w}W / ${S.l}L)` : "-";
  $("wr").textContent = g ? (S.w / g * 100).toFixed(1) + "%" : "-";

  const gap = (S.gain - S.loss) * 20;
  $("mmr").textContent = label(Math.max(0, S.cur + gap));
  $("mmrWins").textContent = gap >= 0 ? "Ήδη ίσο/πάνω" : MMR_PER_WIN > S.gain ? Math.ceil(-gap / (MMR_PER_WIN - S.gain)) : "∞";

  const remain = remainLp();
  $("remain").textContent = remain > 0 ? remain : "✔ Έφτασες!";
  $("winsOnly").textContent = remain <= 0 ? 0 : Math.ceil(remain / Math.max(1, S.gain));

  const cur = need(wr);
  $("gamesNeeded").textContent = !src.games ? "-" : cur.games == null ? "∞" : `${cur.games} (${cur.wins}W / ${cur.losses}L)`;

  $("wrNote").firstElementChild.textContent = src.games ? `Πρόβλεψη με πραγματικό win rate: ${(wr * 100).toFixed(1)}% (${src.label}, ${src.games} games)` : "";
  const rows = [40, 45, 50, 55, 60, 65, 70].map(w => ({ w, pct: w + "%" }));
  if (src.games) rows.push({ w: wr * 100, pct: (wr * 100).toFixed(1) + "% (πραγματικό)" });
  $("tbl").innerHTML = rows.sort((a, b) => a.w - b.w).map(({ w, pct }) => {
    const r = need(w / 100), f = v => v ?? "∞";
    return `<tr><td>${pct}</td><td>${r.net.toFixed(1)}</td><td>${f(r.games)}</td><td style="color:var(--win)">${f(r.wins)}</td><td style="color:var(--loss)">${f(r.losses)}</td></tr>`;
  }).join("");
  renderAccounts();
  renderAnalysis();
  localStorage.setItem(KEY, JSON.stringify(DB));
}

const MIN_PICK_GAMES = 10;
const wrColor = wr => (wr >= 0.5 ? "var(--win)" : "var(--loss)");
const pct = x => (x * 100).toFixed(1) + "%";
const kdaTxt = k => (k ? `${k.k} / ${k.d} / ${k.a}` : "-");
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let sortKey = "wr", sortDir = -1;
const SORTS = { name: c => c.name.toLowerCase(), games: c => c.games, wr: c => c.wr, kda: c => c.kdaRatio };

function renderAnalysis() {
  const q = queueData(), box = $("analysis");
  const sel = $("wrSrc");
  sel.innerHTML = "";
  sel.add(new Option(`Συνολικό ranked (${S.w + S.l ? pct(S.w / (S.w + S.l)) : "-"})`, "ranked"));
  (q?.champions || []).filter(c => c.games >= 5).forEach(c => sel.add(new Option(`Champion: ${c.name} (${pct(c.wr)}, ${c.games}g)`, "c:" + c.name)));
  (q?.roles || []).filter(r => r.games >= 5).forEach(r => sel.add(new Option(`Ρόλος: ${r.role} (${pct(r.wr)}, ${r.games}g)`, "r:" + r.role)));
  sel.value = [...sel.options].some(o => o.value === S.wrSrc) ? S.wrSrc : "ranked";
  if (sel.value !== (S.wrSrc || "ranked")) S.wrSrc = "ranked";

  if (!q) {
    box.innerHTML = "<p><small>Επικόλλησε το source ενός προφίλ για να δεις ανάλυση champions, ρόλων και τελευταίων games.</small></p>";
    return;
  }
  const champs = q.champions.slice().sort((a, b) => {
    const x = SORTS[sortKey](a), y = SORTS[sortKey](b);
    return (x > y ? 1 : x < y ? -1 : b.games - a.games) * sortDir;
  });
  const pool = q.champions.filter(c => c.games >= MIN_PICK_GAMES);
  const byWr = pool.slice().sort((a, b) => b.wr - a.wr);
  const pick = list => list.length ? list.map(c => `${esc(c.name)} ${pct(c.wr)} (${c.games}g)`).join(", ") : "-";
  const rec = acc().profile.matches.filter(m => m.result !== "remake");
  const recW = rec.filter(m => m.result === "win").length;
  const head = (k, t) => `<th data-sort="${k}" style="cursor:pointer">${t}${sortKey === k ? (sortDir < 0 ? " ▼" : " ▲") : ""}</th>`;
  const target = c => { const r = need(c.wr); return !c.games ? "-" : r.games == null ? "∞" : r.games; };

  box.innerHTML = `
    <div class="grid">
      <div class="stat"><span>Games / Winrate (${S.queue === "solo" ? "Solo/Duo" : "Flex"})</span><div class="big">${q.games} · ${q.wr == null ? "-" : pct(q.wr)}</div></div>
      <div class="stat"><span>Μέσο KDA</span><div class="big">${kdaTxt(q.kda)}</div></div>
      <div class="stat"><span>CS/min (τελευταία games)</span><div class="big">${acc().profile.csMin == null ? "-" : acc().profile.csMin.toFixed(1)}</div></div>
      <div class="stat"><span>Τελευταία ${rec.length} games</span><div class="big">${recW}W / ${rec.length - recW}L</div></div>
    </div>
    <p><b style="color:var(--win)">Καλύτερα picks</b> (≥${MIN_PICK_GAMES} games): ${pick(byWr.slice(0, 3))}<br>
       <b style="color:var(--loss)">Χειρότερα picks</b>: ${pick(byWr.slice(Math.max(3, byWr.length - 3)).reverse())}</p>
    <table><thead><tr>${head("name", "Champion")}${head("games", "Games")}<th>W / L</th>${head("wr", "Winrate")}${head("kda", "KDA")}<th>Games για στόχο</th></tr></thead>
    <tbody>${champs.map(c => `<tr><td>${esc(c.name)}</td><td>${c.games}</td><td>${c.wins} / ${c.losses}</td><td style="color:${wrColor(c.wr)};font-weight:600">${pct(c.wr)}</td><td>${kdaTxt(c.kda)} (${c.kdaRatio.toFixed(2)})</td><td>${target(c)}</td></tr>`).join("")}</tbody></table>
    <h3>Ρόλοι</h3>
    <table><thead><tr><th>Ρόλος</th><th>Games</th><th>W / L</th><th>Winrate</th></tr></thead>
    <tbody>${q.roles.map(r => `<tr><td>${esc(r.role)}</td><td>${r.games}</td><td>${r.wins} / ${r.losses}</td><td style="color:${wrColor(r.wr)};font-weight:600">${pct(r.wr)}</td></tr>`).join("")}</tbody></table>
    <h3>Πρόσφατα games</h3>
    <table><thead><tr><th>Champion</th><th>Αποτέλεσμα</th><th>Queue</th><th>KDA</th><th>CS/min</th><th>LP</th></tr></thead>
    <tbody>${acc().profile.matches.map(m => `<tr><td>${esc(m.champion)}</td><td style="color:${m.result === "win" ? "var(--win)" : m.result === "loss" ? "var(--loss)" : "var(--mut)"}">${{ win: "Νίκη", loss: "Ήττα", remake: "Remake" }[m.result]}</td><td>${esc(m.queue)}</td><td>${kdaTxt(m.kda)}</td><td>${m.csMin ?? "-"}</td><td>${m.lp ?? "-"}</td></tr>`).join("")}</tbody></table>`;
  box.querySelectorAll("th[data-sort]").forEach(th => th.onclick = () => {
    const k = th.dataset.sort;
    sortDir = sortKey === k ? -sortDir : k === "name" ? 1 : -1;
    sortKey = k;
    renderAnalysis();
  });
}

function onChange() {
  S.cur = readTotal("cur"); S.tgt = readTotal("tgt");
  S.w = Math.max(0, Math.floor(+$("w").value) || 0);
  S.l = Math.max(0, Math.floor(+$("l").value) || 0);
  S.gain = Math.max(1, +$("gain").value || 1);
  S.loss = Math.max(1, +$("lossLp").value || 1);
  S.queue = $("queue").value;
  S.wrSrc = $("wrSrc").value || "ranked";
  S.url = $("url").value.trim();
  render();
}
["curTier", "curDiv", "curLp", "tgtTier", "tgtDiv", "tgtLp", "w", "l", "gain", "lossLp", "queue", "wrSrc"].forEach(id => $(id).addEventListener("change", onChange));

// ---- leagueofgraphs (parser στο parser.js) ----
function renderAccounts() {
  const sel = $("acct");
  sel.innerHTML = "";
  Object.values(DB.accounts).forEach(a => sel.add(new Option(a.label, a.id)));
  sel.value = DB.active;
  $("delAcct").disabled = Object.keys(DB.accounts).length < 2;
}

function switchTo(id) {
  DB.active = id;
  S = Object.assign(newState(), acc().state);
  acc().state = S;
  $("status").innerHTML = "";
  render();
}
$("acct").addEventListener("change", e => switchTo(e.target.value));
$("delAcct").onclick = () => {
  if (Object.keys(DB.accounts).length < 2 || !confirm(`Διαγραφή του account «${acc().label}»;`)) return;
  delete DB.accounts[DB.active];
  switchTo(Object.keys(DB.accounts)[0]);
};

// Κάθε paste αποθηκεύεται ως ξεχωριστό account (όνομα#tag + region)
function upsertAccount(p) {
  if (!p.name) throw new Error("δεν βρέθηκε όνομα summoner· επικόλλησε το source της σελίδας προφίλ");
  const id = `${p.name}#${p.tag}@${p.region}`.toLowerCase();
  const label = `${p.name}#${p.tag}` + (p.region ? ` (${p.region.toUpperCase()})` : "");
  const prev = DB.accounts[id];
  DB.accounts[id] = { id, label, state: prev ? prev.state : newState(), profile: null };
  DB.active = id;
  S = Object.assign(newState(), acc().state);
  acc().state = S;
}

function apply(found, st) {
  if (found.cur == null && found.w == null) {
    render();
    st.innerHTML = "<small style='color:var(--loss)'>Unranked σε αυτό το queue: αποθηκεύτηκε το account χωρίς rank/W-L.</small>";
    return;
  }
  Object.assign(S, found, { queue: $("queue").value });
  if (S.tgt <= S.cur) S.tgt = Math.min(S.cur + 400, 9 * 400);
  render();
  const got = [found.cur != null && "rank/LP", found.w != null && "W/L"].filter(Boolean).join(" + ");
  st.innerHTML = `<small style='color:var(--win)'>Βρέθηκαν: ${got}. Έλεγξε/διόρθωσε τα πεδία αν χρειάζεται.</small>`;
}

// Επικόλληση του source της σελίδας (Ctrl+U -> αντιγραφή όλων)
$("parseHtml").onclick = () => {
  const st = $("status");
  try {
    const p = parseProfile($("html").value);
    const queue = $("queue").value;
    if (!p.name && !Object.keys(p.queues).length) throw new Error("δεν βρέθηκαν στοιχεία· άλλαξε η σελίδα ή δεν επικόλλησες το source");
    upsertAccount(p);
    acc().profile = { queues: p.queues, matches: p.matches, csMin: p.csMin, ranked: p.ranked };
    S.url = $("url").value.trim() || S.url;
    $("queue").value = queue;
    apply(p.ranked[queue], st);
    $("html").value = "";
  } catch (e) { st.innerHTML = `<small style='color:var(--loss)'>Αποτυχία (${e.message}).</small>`; }
};

render();

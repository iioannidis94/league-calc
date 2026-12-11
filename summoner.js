const $ = id => document.getElementById(id);
const QUEUE_KEY = "lolSummonerQueue";
let QUEUE = localStorage.getItem(QUEUE_KEY) === "flex" ? "flex" : "solo";

const MIN_PICK_GAMES = 10;
const wrColor = wr => (wr >= 0.5 ? "var(--win)" : "var(--loss)");
const pct = x => (x * 100).toFixed(1) + "%";
const kdaTxt = k => (k ? `${k.k} / ${k.d} / ${k.a}` : "-");
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let sortKey = "wr", sortDir = -1;
const SORTS = { name: c => c.name.toLowerCase(), games: c => c.games, wr: c => c.wr, kda: c => c.kdaRatio };

function renderAnalysis() {
  const q = queueData(QUEUE), box = $("analysis");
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

  box.innerHTML = `
    <div class="grid">
      <div class="stat"><span>Games / Winrate (${QUEUE === "solo" ? "Solo/Duo" : "Flex"})</span><div class="big">${q.games} · ${q.wr == null ? "-" : pct(q.wr)}</div></div>
      <div class="stat"><span>Μέσο KDA</span><div class="big">${kdaTxt(q.kda)}</div></div>
      <div class="stat"><span>CS/min (τελευταία games)</span><div class="big">${acc().profile.csMin == null ? "-" : acc().profile.csMin.toFixed(1)}</div></div>
      <div class="stat"><span>Τελευταία ${rec.length} games</span><div class="big">${recW}W / ${rec.length - recW}L</div></div>
    </div>
    <p><b style="color:var(--win)">Καλύτερα picks</b> (≥${MIN_PICK_GAMES} games): ${pick(byWr.slice(0, 3))}<br>
       <b style="color:var(--loss)">Χειρότερα picks</b>: ${pick(byWr.slice(Math.max(3, byWr.length - 3)).reverse())}</p>
    <table><thead><tr>${head("name", "Champion")}${head("games", "Games")}<th>W / L</th>${head("wr", "Winrate")}${head("kda", "KDA")}</tr></thead>
    <tbody>${champs.map(c => `<tr><td>${esc(c.name)}</td><td>${c.games}</td><td>${c.wins} / ${c.losses}</td><td style="color:${wrColor(c.wr)};font-weight:600">${pct(c.wr)}</td><td>${kdaTxt(c.kda)} (${c.kdaRatio.toFixed(2)})</td></tr>`).join("")}</tbody></table>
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


function refresh() {
  fillAccountSelect($("acct"), refresh);
  $("delAcct").disabled = Object.keys(DB.accounts).length < 2;
  $("queue").value = QUEUE;
  renderAnalysis();
}
$("queue").onchange = e => { QUEUE = e.target.value; localStorage.setItem(QUEUE_KEY, QUEUE); renderAnalysis(); };
$("delAcct").onclick = () => {
  if (Object.keys(DB.accounts).length < 2 || !confirm(`Διαγραφή του account «${acc().label}»;`)) return;
  const id = DB.active;
  delete DB.accounts[id];
  localStorage.removeItem(`lolCalcState:${id}`);
  DB.active = Object.keys(DB.accounts)[0];
  saveAccounts();
  refresh();
};

// Επικόλληση του source της σελίδας (Ctrl+U -> αντιγραφή όλων)
$("parseHtml").onclick = () => {
  const st = $("status");
  try {
    const p = parseProfile($("html").value);
    if (!p.name && !Object.keys(p.queues).length) throw new Error("δεν βρέθηκαν στοιχεία· δεν επικόλλησες το source ή άλλαξε η σελίδα");
    upsertAccount(p);
    $("html").value = "";
    refresh();
    const r = p.ranked[QUEUE];
    st.innerHTML = `<small style='color:var(--win)'>Αποθηκεύτηκε: ${acc().label}${r.cur == null ? " (unranked σε αυτό το queue)" : ""}. Το <a href="index.html">League Calc</a> ενημερώθηκε με rank/LP και W/L.</small>`;
  } catch (e) { st.innerHTML = `<small style='color:var(--loss)'>Αποτυχία (${e.message}).</small>`; }
};

refresh();

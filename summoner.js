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

function render() {
  writeTotal("cur", S.cur);
  writeTotal("tgt", S.tgt);
  $("w").value = S.w; $("l").value = S.l;
  $("gain").value = S.gain; $("lossLp").value = S.loss;
  $("url").value = S.url; $("queue").value = S.queue;

  const g = S.w + S.l;
  const wr = g ? S.w / g : 0.5;
  $("curLabel").textContent = label(S.cur);
  $("tgtLabel").textContent = label(S.tgt);
  $("games").textContent = g ? `${g} (${S.w}W / ${S.l}L)` : "-";
  $("wr").textContent = g ? (wr * 100).toFixed(1) + "%" : "-";

  const gap = (S.gain - S.loss) * 20;
  $("mmr").textContent = label(Math.max(0, S.cur + gap));
  $("mmrWins").textContent = gap >= 0 ? "Ήδη ίσο/πάνω" : MMR_PER_WIN > S.gain ? Math.ceil(-gap / (MMR_PER_WIN - S.gain)) : "∞";

  const remain = S.tgt - S.cur;
  $("remain").textContent = remain > 0 ? remain : "✔ Έφτασες!";
  $("winsOnly").textContent = remain <= 0 ? 0 : Math.ceil(remain / Math.max(1, S.gain));

  const need = p => {
    const net = p * S.gain - (1 - p) * S.loss;
    if (remain <= 0) return { net, games: 0, wins: 0, losses: 0 };
    if (net <= 0) return { net };
    const games = Math.ceil(remain / net), wins = Math.round(games * p);
    return { net, games, wins, losses: games - wins };
  };
  const cur = need(wr);
  $("gamesNeeded").textContent = !g ? "-" : cur.games == null ? "∞" : `${cur.games} (${cur.wins}W / ${cur.losses}L)`;

  $("tbl").innerHTML = [40, 45, 50, 55, 60, 65, 70].map(w => {
    const r = need(w / 100), f = v => v ?? "∞";
    return `<tr><td>${w}%</td><td>${r.net.toFixed(1)}</td><td>${f(r.games)}</td><td style="color:var(--win)">${f(r.wins)}</td><td style="color:var(--loss)">${f(r.losses)}</td></tr>`;
  }).join("");
  renderAccounts();
  localStorage.setItem(KEY, JSON.stringify(DB));
}

function onChange() {
  S.cur = readTotal("cur"); S.tgt = readTotal("tgt");
  S.w = Math.max(0, Math.floor(+$("w").value) || 0);
  S.l = Math.max(0, Math.floor(+$("l").value) || 0);
  S.gain = Math.max(1, +$("gain").value || 1);
  S.loss = Math.max(1, +$("lossLp").value || 1);
  S.queue = $("queue").value;
  S.url = $("url").value.trim();
  render();
}
["curTier", "curDiv", "curLp", "tgtTier", "tgtDiv", "tgtLp", "w", "l", "gain", "lossLp", "queue"].forEach(id => $(id).addEventListener("change", onChange));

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

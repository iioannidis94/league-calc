const TIERS = ["Iron","Bronze","Silver","Gold","Platinum","Emerald","Diamond","Master","Grandmaster","Challenger"];
const DIVS = ["IV","III","II","I"];
const APEX = 7; // Master+ δεν έχουν divisions
const KEY = "lolCalcState";
const $ = id => document.getElementById(id);

let S = { cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, history: [] };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}

const save = () => localStorage.setItem(KEY, JSON.stringify(S));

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

  const rg = (S.rw || 0) + (S.rl || 0);
  $("rGames").textContent = rg ? `${rg} (${S.rw}W / ${S.rl}L)` : "-";
  $("rWr").textContent = rg ? Math.round(S.rw / rg * 100) + "%" : "-";
  const gap = (S.gain - S.loss) * 20; // MMR - rank, σε LP
  $("mmr").textContent = label(Math.max(0, S.cur + gap));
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

function game(win) {
  S.history.push({ cur: S.cur, w: S.w, l: S.l });
  if (win) { S.w++; S.cur += S.gain; } else { S.l++; S.cur = Math.max(0, S.cur - S.loss); }
  render();
}
$("addWin").onclick = () => game(true);
$("addLoss").onclick = () => game(false);
$("undo").onclick = () => {
  const h = S.history.pop();
  if (h) { S.cur = h.cur; S.w = h.w; S.l = h.l; render(); }
};
$("reset").onclick = () => { S.w = S.l = 0; S.history = []; S.start = S.cur; render(); };

render();

// ---- Riot data (μέσω proxy worker) ----
const PROXY = "https://league-calc-proxy.YOUR-SUBDOMAIN.workers.dev"; // άλλαξέ το μετά το deploy
$("fetchBtn").onclick = async () => {
  const st = $("pStatus");
  st.textContent = "Φόρτωση…";
  try {
    const q = new URLSearchParams({ name: $("pName").value.trim(), tag: $("pTag").value.trim(), platform: $("pPlat").value });
    const r = await fetch(`${PROXY}/?${q}`);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || r.status);
    if (d.rank) {
      S.rw = d.rank.wins; S.rl = d.rank.losses;
      S.cur = toTotal(d.rank.tier, d.rank.div, d.rank.lp);
      S.start = S.cur;
      if (S.tgt <= S.cur) S.tgt = Math.min(S.cur + 400, 7 * 400);
    }
    const wr = d.recent.games ? Math.round(d.recent.wins / d.recent.games * 100) : 0;
    st.textContent = `${d.player}: ${d.rank ? `${d.rank.tierName} ${d.rank.lp} LP, ${d.rank.wins}W/${d.rank.losses}L` : "Unranked"} · τελευταία ${d.recent.games} games: ${wr}% WR`;
    $("champs").innerHTML = `<table><thead><tr><th>Champion</th><th>Games</th><th>Winrate</th><th>KDA</th></tr></thead><tbody>${
      d.champions.map(c => `<tr><td>${c.champion}</td><td>${c.games}</td><td style="color:var(--${c.winrate >= .5 ? "win" : "loss"})">${Math.round(c.winrate * 100)}%</td><td>${c.kda.toFixed(2)}</td></tr>`).join("")
    }</tbody></table>`;
    render();
  } catch (e) {
    st.textContent = "Σφάλμα: " + e.message;
  }
};

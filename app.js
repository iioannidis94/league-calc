const $ = id => document.getElementById(id);
const DEFAULT_S = () => ({ cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, dodges: 0, net: 0, shield: 0, sessions: [], landing: 50, history: [], glog: [] });

// Κάθε queue (solo/flex) έχει δικά του rank, στόχο, LP, W/L, ιστορικό και roster
const QUEUE_LABELS = { solo: "Solo/Duo", flex: "Flex 5v5" };
const QFIELDS = ["cur", "tgt", "gain", "loss", "w", "l", "dodges", "net", "shield", "sessions", "history", "glog", "start", "rw", "rl", "roster", "lpSrc", "lpMan", "lpLock"];

// Το ενεργό account (lolSummonerAccounts) ορίζει με ποιο κλειδί αποθηκεύεται το calc state εδώ
let KEY = calcKey();
let S = DEFAULT_S();
function stash() { S.queues[S.q] = Object.fromEntries(QFIELDS.map(k => [k, S[k]])); }
const save = () => { stash(); storeSet(KEY, JSON.stringify(S)); };
// Αν γεμίσει ο χώρος του browser (~5 MB): μήνυμα αντί για σιωπηλή απώλεια
let storageWarned = 0;
function onStorageError() {
  if (Date.now() - storageWarned < 10000) return;
  storageWarned = Date.now();
  const msg = "Γέμισε ο χώρος αποθήκευσης του browser. Κάνε Backup από τα Summoners και σβήσε accounts που δεν χρειάζεσαι.";
  typeof toast === "function" ? toast(msg, true) : alert(msg);
}

// LP/Win και LP/Loss από τα πρόσφατα games του import (μόνο για όσες πλευρές βρέθηκαν LP)
// LP ανά win/loss από το import, ανά πλευρά:
//  - όποια πλευρά βρέθηκε στο import ενημερώνεται (και παύει να είναι «χειροκίνητη»)
//  - όποια δεν βρέθηκε κρατά την τιμή που έχεις (χειροκίνητη ή προεπιλογή)
//  - με κλείδωμα (lpLock) το import δεν αλλάζει τίποτα
function seedLp(dst, lp) {
  if (!lp || dst.lpLock) return;
  const man = { w: false, l: false, ...(dst.lpMan || {}) };
  if (lp.gain != null) { dst.gain = lp.gain; man.w = false; }
  if (lp.loss != null) { dst.loss = lp.loss; man.l = false; }
  dst.lpMan = man;
  dst.lpSrc = { nw: lp.nw, nl: lp.nl };
}
// Παλιά αποθηκευμένα states (#26): lpManual σήμαινε «κλειδωμένο». Τώρα γίνεται «χειροκίνητο» χωρίς κλείδωμα
function migrateLp(x) {
  if (x && x.lpManual) { x.lpMan = { w: true, l: true }; delete x.lpManual; }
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
  migrateLp(S); Object.values(S.queues).forEach(migrateLp);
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
  // Πεδία LP στο hero: δεν τα πειράζουμε όσο γράφεις μέσα τους
  if (document.activeElement !== $("heroGain")) $("heroGain").value = S.gain;
  if (document.activeElement !== $("heroLoss")) $("heroLoss").value = S.loss;
  const coef = S.coef || 20, mpw = S.mpw || 25;
  const gap = (S.gain - S.loss) * coef; // MMR - rank, σε LP
  const n = (S.glog || []).filter(g => g.real).slice(-AVG_N).length;
  const spread = n ? Math.round(100 / Math.sqrt(n)) : 0; // λιγότερα δεδομένα = μεγαλύτερο εύρος
  $("mmr").textContent = label(Math.max(0, S.cur + gap)) + (spread ? ` (±${spread} LP)` : "");
  const sg = x => (x >= 0 ? "+" : "−") + Math.abs(x);
  $("mmrRange").textContent = spread ? `εύρος ${sg(gap - spread)} έως ${sg(gap + spread)} LP` : `≈ ${label(Math.max(0, S.cur + gap))}`;
  $("heroMmr").textContent = sg(gap) + " LP";
  $("heroMmr").className = "val " + (gap > 0 ? "pos" : gap < 0 ? "neg" : "");
  // Από πού έρχονται τα LP: import / πραγματικά games / χειροκίνητα / προεπιλογή (τότε προειδοποίηση)
  const src = S.lpSrc, imp = acc().profile?.lp?.[S.q], info = $("avgInfo");
  // Πηγή ανά πλευρά: import (πλήθος games) / χειροκίνητο / τα games σου / προεπιλογή
  const man = S.lpMan || {};
  const side = (k, cnt) => man[k] ? "χειροκίνητο" : src && cnt ? `import (${cnt})` : n ? "τα games σου" : null;
  const sw = side("w", src?.nw), sl = side("l", src?.nl);
  const canReset = !S.lpLock && ((man.w && imp?.gain != null) || (man.l && imp?.loss != null));
  info.classList.toggle("warn", !S.lpLock && (!sw || !sl));
  const miss = !sw && !sl ? `${QUEUE_LABELS[S.q]}: δεν βρέθηκαν LP, γράψε τα` : !sw ? "win: <b>γράψε το</b>" : !sl ? "loss: <b>γράψε το</b>" : "";
  info.innerHTML = (S.lpLock ? "κλειδωμένα (το import δεν τα αλλάζει)"
    : [sw && sl && sw === sl ? sw : [sw && `win: ${sw}`, sl && `loss: ${sl}`].filter(Boolean).join(" · "), miss].filter(Boolean).join(" · "))
    + ` · <button class="link" id="lpLock" title="${S.lpLock ? "Τα επόμενα imports θα ενημερώνουν ξανά τα LP" : "Κράτα αυτά τα LP. Τα imports δεν θα τα αλλάζουν"}">${S.lpLock ? "ξεκλείδωμα" : "κλείδωμα"}</button>`
    + (canReset ? ` · <button class="link" id="lpReset">↺ από import</button>` : "");
  $("lpLock").onclick = () => { S.lpLock = !S.lpLock; if (!S.lpLock) seedLp(S, imp); render(); };
  if ($("lpReset")) $("lpReset").onclick = () => { S.lpMan = { w: false, l: false }; seedLp(S, imp); render(); };
  $("mmrWins").textContent = gap >= 0 ? "Ήδη ίσο/πάνω" : mpw > S.gain ? Math.ceil(-gap / (mpw - S.gain)) : "∞";

  if (S.start == null) S.start = S.cur;
  const span = S.tgt - S.start;
  const pct = span <= 0 ? 100 : Math.min(100, Math.max(0, (S.cur - S.start) / span * 100));
  $("bar").style.width = pct + "%";
  const net = S.net || 0, nc = net < 0 ? "var(--loss)" : "var(--win)";
  $("net").textContent = (net > 0 ? "+" : net < 0 ? "−" : "") + Math.abs(net) + " LP";
  $("net").style.color = net === 0 ? "" : nc;
  $("netInfo").textContent = net > 0 ? `${net} LP πάνω από την αρχή του session` : net < 0 ? `${-net} LP κάτω από την αρχή του session` : "Στα ίδια LP με την αρχή του session";
  $("netInfo").style.color = net === 0 ? "" : nc;

  const remain = S.tgt - S.cur;
  $("targetWarn").textContent = S.tgt <= S.cur ? "Ο στόχος είναι ίσος ή χαμηλότερα από το τωρινό rank." : "";
  $("remain").textContent = remain > 0 ? `${remain} LP απομένουν` : "Έφτασες τον στόχο";
  $("winsOnly").textContent = remain <= 0 ? "" : ` · ${Math.ceil(remain / Math.max(1, S.gain))} wins χωρίς loss`;
  renderHeroWins(remain);
  $("shieldInfo").textContent = S.shield > 0 ? `Shield: ${S.shield} games ακόμα (δεν πέφτεις tier)` : "";
  const tr = lpTrend(), arrow = (x, inv) => x == null || Math.abs(x) < 1 ? "" : (x > 0) !== !!inv ? `↑${Math.abs(x).toFixed(0)}` : `↓${Math.abs(x).toFixed(0)}`;
  const tw = arrow(tr.w), tl = arrow(tr.l, true);
  $("lpTrend").textContent = tw || tl ? `τάση: win ${tw || "="} · loss ${tl || "="}` : "";
  $("lpTrend").title = "Σύγκριση των νεότερων με τα παλαιότερα games του import (↑ = καλύτερα: περισσότερα LP ανά win ή λιγότερα ανά loss)";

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
    rows.push(`<tr><td>${wr}%</td><td>${net.toFixed(1)}</td><td>${games}</td><td class="pos">${wins}</td><td class="neg">${losses}</td><td class="tp" data-wr="${wr}">…</td></tr>`);
  }
  $("tbl").innerHTML = rows.join("");
  tblProbKey = ""; fillTableProbs();
  renderExtras(remain);
  if (analysisReady) renderAnalysis();
  if (typeof renderPool === "function") renderPool();
  if (typeof renderProgress === "function") renderProgress();
  if (typeof renderHabits === "function") renderHabits();
  save();
}

// Games/wins για τον στόχο με winrate p (σταθερά LP, χωρίς shields). null = δεν φτάνεις ποτέ
function needFor(p, remain) {
  if (remain <= 0) return { games: 0, wins: 0 };
  const net = p * S.gain - (1 - p) * S.loss;
  if (net <= 0) return null;
  const games = Math.ceil(remain / net);
  return { games, wins: Math.round(games * p) };
}
// WR ενός champion/lane «τραβηγμένο» προς τον μέσο όρο σου: με λίγα games μένει κοντά στο base, με πολλά ≈ πραγματικό
const SHRINK_GAMES = 15;
const adjWrOf = (wins, games, base) => (wins + SHRINK_GAMES * base) / (games + SHRINK_GAMES);
// Κείμενο «games · wins» για τον στόχο με winrate p (σταθερά LP ανά win/loss)
function goalTxt(p, remain) {
  if (remain <= 0) return "✓";
  const n = needFor(p, remain);
  return n ? `${n.games}g · ${n.wins}W` : "∞";
}
function seasonWr() {
  const g = (S.rw || 0) + (S.rl || 0);
  return g ? S.rw / g : null;
}
// Games του τρέχοντος queue (χωρίς remakes), νεότερο πρώτο: από το μόνιμο ιστορικό όλων των imports,
// αλλιώς από το τελευταίο import
function queueGames(withRemakes) {
  const re = S.q === "flex" ? /flex/i : /solo/i, a = acc();
  const src = a.games?.length ? a.games : a.profile?.matches || [];
  return src.filter(m => re.test(m.queue || "") && (withRemakes || m.result !== "remake"));
}
// Τα πρόσφατα (έως 20) games του queue
function recentMatches() { return queueGames().slice(0, 20); }
// WR για το hero: σεζόν, πρόσφατα (τελευταία games του import) ή σταθερό 50/55%
const WR_MODES = { season: "Σεζόν", recent: "Πρόσφατα", 50: "50%", 55: "55%" };
function heroWr() {
  const mode = S.wrMode || "season";
  if (mode === "recent") {
    const m = recentMatches();
    if (m.length >= 3) return { p: m.filter(x => x.result === "win").length / m.length, txt: `WR τελευταίων ${m.length} games` };
  }
  if (mode === "50" || mode === "55") return { p: +mode / 100, txt: `WR ${mode}%` };
  if (mode === "custom" && S.wrCustom > 0) return { p: S.wrCustom / 100, txt: "WR (δικό σου)" };
  const s = seasonWr();
  return s == null ? { p: 0.5, txt: "WR 50% (χωρίς σεζόν)" } : { p: s, txt: "WR σεζόν" };
}
// Ελάχιστα wins στα επόμενα n games για να πιάσεις τον στόχο (null = δεν γίνεται σε n)
function winsInNext(n, remain) {
  if (remain <= 0) return 0;
  const w = Math.ceil((remain + n * S.loss) / (S.gain + S.loss));
  return w <= n ? w : null;
}
// Μέση διάρκεια game (λεπτά) από τα πρόσφατα games του import
const avgGameMin = () => { const m = recentMatches().filter(x => x.seconds > 300); return m.length ? m.reduce((t, x) => t + x.seconds, 0) / m.length / 60 : null; };
function renderHeroWins(remain) {
  const { p, txt } = heroWr(), n = needFor(p, remain), pct = Math.round(p * 1000) / 10;
  $("heroWins").textContent = remain <= 0 ? "0" : n ? n.wins : "∞";
  const mins = avgGameMin(), w20 = winsInNext(20, remain);
  const time = n && n.games && mins ? ` · ~${Math.round(n.games * mins / 60)} ώρες παιχνίδι` : "";
  $("heroWinsSub").innerHTML = remain <= 0 ? "Ο στόχος έχει επιτευχθεί"
    : (n ? `σε ~${n.games} games στο ${pct}%${time}` : `με ${pct}% δεν ανεβαίνεις`)
      + `<br>ή ${w20 == null ? "δεν φτάνεις σε 20 games" : `≥${w20} wins στα επόμενα 20`}`;
  $("heroWr").textContent = `${txt} ${pct}%`;
  document.querySelectorAll("[data-wr]").forEach(b => b.classList.toggle("on", b.dataset.wr === (S.wrMode || "season")));
  const ci = $("wrCustom");
  ci.hidden = S.wrMode !== "custom";
  if (document.activeElement !== ci) ci.value = S.wrCustom || "";
}
document.querySelectorAll("[data-wr]").forEach(b => b.addEventListener("click", () => {
  S.wrMode = b.dataset.wr;
  if (S.wrMode === "custom") { if (!S.wrCustom) S.wrCustom = 53; render(); $("wrCustom").focus(); $("wrCustom").select(); }
  else render();
}));
// Δικό σου WR (π.χ. 53%) για το «τι αν»: αλλάζει hero, πιθανότητα και προσομοίωση
$("wrCustom").addEventListener("change", () => { const v = Math.min(99, Math.max(1, +$("wrCustom").value || 0)); if (v) S.wrCustom = Math.round(v * 10) / 10; render(); });
$("wrCustom").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });

// Τάση LP από τα πρόσφατα games του import: νεότερα vs παλαιότερα (θετικό = καλυτερεύει)
function lpTrend() {
  const ms = recentMatches().filter(m => m.lp);
  const half = l => { if (l.length < 4) return null; const h = Math.floor(l.length / 2), av = x => x.reduce((t, y) => t + y, 0) / x.length; return av(l.slice(0, h)) - av(l.slice(h)); };
  return { w: half(ms.filter(m => m.lp > 0).map(m => m.lp)), l: half(ms.filter(m => m.lp < 0).map(m => -m.lp)) };
}

function onManualChange() {
  S.cur = readInputs("cur");
  S.tgt = readInputs("tgt");
  const g = Math.max(1, +$("gain").value || 1), l = Math.max(1, +$("lossLp").value || 1);
  // Χειροκίνητη αλλαγή: μετράει μέχρι το επόμενο import που φέρνει τιμή για αυτή την πλευρά (εκτός αν κλειδώσεις)
  S.lpMan = { w: false, l: false, ...(S.lpMan || {}) };
  if (g !== S.gain) S.lpMan.w = true;
  if (l !== S.loss) S.lpMan.l = true;
  S.gain = g;
  S.loss = l;
  S.start = S.cur;
  render();
}
// LP ανά win / loss κατευθείαν από το hero (ανά queue). Το επόμενο import τα ενημερώνει όπου βρει data, εκτός αν κλειδώσεις
["heroGain", "heroLoss"].forEach(id => $(id).addEventListener("change", () => {
  const v = Math.max(1, Math.round(+$(id).value) || 0);
  if (!v) { render(); return; }
  S.lpMan = { w: false, l: false, ...(S.lpMan || {}) };
  if (id === "heroGain") { S.gain = v; S.lpMan.w = true; } else { S.loss = v; S.lpMan.l = true; }
  render();
}));
["heroGain", "heroLoss"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); }));

// Όρια GM / Challenger (κοινά για όλους τους summoners)
$("apexGm").value = APEX_CUT.gm ?? ""; $("apexCh").value = APEX_CUT.ch ?? "";
["apexGm", "apexCh"].forEach(id => $(id).addEventListener("change", () => {
  const v = $(id).value === "" ? null : Math.max(0, Math.round(+$(id).value));
  APEX_CUT[id === "apexGm" ? "gm" : "ch"] = v;
  try { localStorage.setItem("lolApexCut", JSON.stringify(APEX_CUT)); } catch {}
  render();
}));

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
        <img src="champions/img/${esc(p.id)}.png" data-id="${esc(p.id)}" alt="" width="48" height="48" loading="lazy" decoding="async">
        <b>${esc(champName(p.id))}</b>
        <div class="wl">
          <label>Games <input type="number" min="0" value="${p.w + p.l}" data-f="g" data-k="${k}" data-i="${i}"></label>
          <label>WR % <input type="number" min="0" max="100" step="0.1" value="${p.w + p.l ? Math.round(p.w / (p.w + p.l) * 1000) / 10 : ""}" placeholder="%" data-f="wr" data-k="${k}" data-i="${i}"></label>
        </div>
        <div><span class="pos">${p.w}W</span> / <span class="neg">${p.l}L</span> · <b>${pct(p.w, p.l)}</b></div>
        <div class="btns">
          <button class="win" data-a="w" data-k="${k}" data-i="${i}">+1 Win</button>
          <button class="loss" data-a="l" data-k="${k}" data-i="${i}">+1 Loss</button>
          <button class="btn" data-a="u" data-k="${k}" data-i="${i}">Undo</button>
        </div>
      </div>`).join("");
    const add = picks.length < MAX_PICKS
      ? `<div class="addpick"><input list="champList" placeholder="Champion…" data-in="${k}"><button class="btn" data-a="add" data-k="${k}">Πρόσθεσε</button></div>` : "";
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
function markQueue() { document.querySelectorAll("[data-q]").forEach(b => b.classList.toggle("on", b.dataset.q === S.q)); }
markQueue();
document.querySelectorAll("[data-q]").forEach(b => b.addEventListener("click", () => setQueue(b.dataset.q)));
function setQueue(q) {
  if (q === S.q || !QUEUE_LABELS[q]) return;
  stash();
  S.q = q;
  markQueue();
  const d = { cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, dodges: 0, net: 0, shield: 0, sessions: [], history: [], glog: [], start: null, rw: 0, rl: 0, roster: null, lpSrc: null, lpMan: null, lpLock: false };
  Object.assign(S, d, S.queues[S.q] || {});
  seedFromProfile();
  S.roster = fixRoster(S.roster);
  render(); renderRoster(); renderAnalysis();
}

// ---- Account switch (import paste πιο κάτω): αλλάζει ποιο calc state (lolCalcState[:id]) διαβάζεται/γράφεται ----
function onAccountSwitch() {
  save();
  loadAccountState();
  markQueue();
  S.roster = fixRoster(S.roster);
  $("delAcct").disabled = DB.active === "manual";
  render(); renderRoster(); renderAnalysis();
}
if ($("acctSel")) {
  fillAccountSelect($("acctSel"), onAccountSwitch);
  $("delAcct").disabled = DB.active === "manual";
}
// Διαγραφή account (και του calc state του). Το «Χειροκίνητο» δεν σβήνεται
function deleteAccount(id) {
  const a = DB.accounts[id];
  if (!a || id === "manual" || !confirm(`Διαγραφή του «${a.label}» με όλα τα stats του; (Κάνε πρώτα Backup αν θες να το κρατήσεις.)`)) return false;
  if (id === DB.active) save();
  delete DB.accounts[id];
  localStorage.removeItem(calcKeyOf(id));
  if (DB.active === id) { DB.active = realAccounts()[0]?.id || "manual"; saveAccounts(); fillAccountSelect($("acctSel"), onAccountSwitch); loadAccountState(); onAfterAccountChange(); }
  else { saveAccounts(); fillAccountSelect($("acctSel"), onAccountSwitch); }
  return true;
}
function onAfterAccountChange() {
  markQueue();
  S.roster = fixRoster(S.roster);
  $("delAcct").disabled = DB.active === "manual";
  render(); renderRoster(); renderAnalysis();
}
// Άνοιγμα άλλου account (από το Summoners)
function switchAccount(id) {
  if (!DB.accounts[id] || id === DB.active) return;
  save();
  DB.active = id;
  saveAccounts();
  $("acctSel").value = id;
  loadAccountState();
  onAfterAccountChange();
}
$("delAcct").onclick = () => deleteAccount(DB.active);

// ---- Import από leagueofgraphs (Ctrl+U): ενημερώνει rank/LP + W/L και στα δύο queues, μαζί με την ανάλυση ----
function applyProfileToQueues(p) {
  const defaults = () => ({ cur: 0, tgt: 0, gain: 20, loss: 18, w: 0, l: 0, dodges: 0, net: 0, shield: 0, sessions: [], history: [], glog: [], start: null, rw: 0, rl: 0, roster: null, lpSrc: null, lpMan: null, lpLock: false });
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
    if (isChampionsPage($("pasteHtml").value)) {
      const r = importChampions($("pasteHtml").value);
      loadAccountState();
      S.roster = fixRoster(S.roster);
      fillAccountSelect($("acctSel"), onAccountSwitch);
      $("delAcct").disabled = DB.active === "manual";
      markQueue();
      render(); renderRoster(); renderAnalysis();
      $("pasteHtml").value = "";
      closeDlg($("importDlg"));
      const diff = typeof recordSnapshot === "function" ? recordSnapshot() : "";
      if (typeof renderProgress === "function") renderProgress();
      toast(`Champion pool: ${r.label} · Solo/Duo ${r.solo} champions · Flex ${r.flex} champions${diff ? "\n" + diff : ""}`);
      autoBackup();
      $("poolCard").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const p = parseProfile($("pasteHtml").value);
    if (!p.name && !Object.keys(p.queues).length) throw new Error("δεν βρέθηκαν στοιχεία· δεν επικόλλησες το source ή άλλαξε η σελίδα");
    upsertAccount(p);
    loadAccountState();
    applyProfileToQueues(p);
    S.roster = fixRoster(S.roster);
    save();
    fillAccountSelect($("acctSel"), onAccountSwitch);
    $("delAcct").disabled = DB.active === "manual";
    render(); renderRoster(); renderAnalysis();
    $("pasteHtml").value = "";
    closeDlg($("importDlg"));
    const lpTxt = x => x ? `, LP/game ${x.gain != null ? "+" + x.gain : "-"} / ${x.loss != null ? "−" + x.loss : "-"}` : "";
    const fmt = r => r.cur != null ? `${label(r.cur)}${r.w != null ? ` (${r.w}W/${r.l}L)` : ""}` : (r.w != null ? `${r.w}W/${r.l}L` : "-");
    const diff = typeof recordSnapshot === "function" ? recordSnapshot() : "";
    if (typeof renderProgress === "function") renderProgress();
    const nAdd = acc().lastAdded;
    toast(`Ενημερώθηκε: ${acc().label}${nAdd ? ` · +${nAdd} νέα games στο ιστορικό` : ""} · Solo/Duo: ${fmt(p.ranked.solo)}${lpTxt(p.lp?.solo)} · Flex: ${fmt(p.ranked.flex)}${lpTxt(p.lp?.flex)}${diff ? "\n" + diff : ""}`);
    autoBackup();
  } catch (e) {
    st.innerHTML = `<small class="neg">Αποτυχία (${esc(e.message)}).</small>`;
    if (!$("importDlg").open) toast(`Το import απέτυχε (${e.message}).`, true);
  }
};

// ---- Dialogs, toast, γρήγορο paste, shortcuts ----
function openDlg(d) { if (d.open) return; d.showModal ? d.showModal() : d.setAttribute("open", ""); }
function closeDlg(d) { if (!d.open) return; d.close ? d.close() : d.removeAttribute("open"); }
let toastT;
function toast(msg, err) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.toggle("err", !!err);
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), err ? 7000 : 5000);
}
$("openImport").onclick = () => { openDlg($("importDlg")); $("pasteHtml").focus(); };
$("openSettings").onclick = () => openDlg($("settingsDlg"));
$("tgtLabel").onclick = () => { openDlg($("settingsDlg")); $("tgtTier").focus(); };
// Κλικ στο backdrop κλείνει το dialog
["importDlg", "settingsDlg"].forEach(id => $(id).addEventListener("click", e => { if (e.target === e.currentTarget) closeDlg(e.currentTarget); }));

const isField = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
// Ctrl+V οπουδήποτε (εκτός πεδίων): αν είναι source του leagueofgraphs, γίνεται import κατευθείαν
document.addEventListener("paste", e => {
  if (isField(e.target)) return;
  const txt = e.clipboardData?.getData("text") || "";
  if (!/lolg-|leagueofgraphs/i.test(txt)) return;
  e.preventDefault();
  $("pasteHtml").value = txt;
  $("parseHtml").click();
});
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || isField(e.target) || document.querySelector("dialog[open]")) return;
  const k = e.key.toLowerCase();
  const act = { w: () => addGame(true), l: () => addGame(false), u: () => $("undo").click(), i: () => $("openImport").click(), s: () => $("openSettings").click(), a: () => $("openSummoners").click() }[k];
  if (act) { e.preventDefault(); act(); }
});

// ---- Ανάλυση champions/lanes (από το import) ----
const MIN_PICK_GAMES = 10;
const wrColor = wr => (wr >= 0.5 ? "var(--win)" : "var(--loss)");
const wrPct = x => (x * 100).toFixed(1) + "%";
const kdaTxt = k => (k ? `${k.k} / ${k.d} / ${k.a}` : "-");
let anSortKey = "wr", anSortDir = -1;
const AN_SORTS = { name: c => c.name.toLowerCase(), games: c => c.games, wr: c => c.wr, kda: c => c.kdaRatio };

function renderAnalysis() {
  const q = queueData(S.q), box = $("analysis");
  renderRecent();
  if (!q) {
    box.innerHTML = `<p class="empty">Κάνε import (Ctrl+V με το source του leagueofgraphs) για να δεις champions, lanes και picks.</p>`;
    return;
  }
  const champs = q.champions.slice().sort((a, b) => {
    const g = c => -(needFor(champScore(c.wins, c.games, q.wr ?? 0.5, c.name).score, S.tgt - S.cur)?.games ?? 1e9);
    const x = anSortKey === "goal" ? g(a) : AN_SORTS[anSortKey](a);
    const y = anSortKey === "goal" ? g(b) : AN_SORTS[anSortKey](b);
    return (x > y ? 1 : x < y ? -1 : b.games - a.games) * anSortDir;
  });
  const pool = q.champions.filter(c => c.games >= MIN_PICK_GAMES);
  // Κατάταξη με score (σίγουρο WR + δυναμικό soloQ), όχι με το σκέτο WR
  const qb = q.wr ?? 0.5;
  // Μέσος όρος για σύγκριση KDA: όλο το pool (σελίδα Champions) αν υπάρχει, αλλιώς οι champions του προφίλ
  const kprof = kdaProfile(acc().champs?.queues?.[QMAP[S.q]] || q.champions);
  const perfOf = c => kdaPerf(c, kprof);
  const byWr = pool.map(c => ({ ...c, sc: champScore(c.wins, c.games, qb, c.name, perfOf(c).perf).score })).sort((a, b) => b.sc - a.sc);
  const pick = (list, withGoal) => list.length ? list.map(c => `${esc(c.name)} <span style="color:${wrColor(c.wr)}">${wrPct(c.wr)}</span> <small>${c.games}g${withGoal ? ` → στόχος ${goal(c)}` : ""}</small>`).join(" · ") : "-";
  const head = (k, t, tip) => `<th data-sort="${k}"${tip ? ` title="${tip}"` : ""}>${t}${anSortKey === k ? (anSortDir < 0 ? " ▾" : " ▴") : ""}</th>`;
  const maxG = Math.max(1, ...q.roles.map(r => r.games));
  // Για στόχο: games/wins αν παίζεις μόνο αυτόν τον champion / αυτό το lane, με το (διορθωμένο) WR του
  const base = q.wr ?? 0.5, remain = S.tgt - S.cur;
  // Ίδιο score με το Champion pool: σίγουρο WR (λίγα games = πιο συντηρητικό) + δυναμικό soloQ του champion
  const adj = x => champScore(x.wins, x.games, base, x.name || x.role, x.kda ? kdaPerf(x, kdaProfile(acc().champs?.queues?.[QMAP[S.q]] || q.champions)).perf : 0).score;
  const goal = x => goalTxt(adj(x), remain);
  const csMin = acc().profile.csMin;

  box.innerHTML = `
    <div class="an-top">
      <div><span class="lbl">Games · WR</span><b>${q.games} · <span style="color:${q.wr == null ? "inherit" : wrColor(q.wr)}">${q.wr == null ? "-" : wrPct(q.wr)}</span></b></div>
      <div><span class="lbl">Μέσο KDA</span><b>${kdaTxt(q.kda)}</b></div>
      <div><span class="lbl">CS/min</span><b>${csMin == null ? "-" : csMin.toFixed(1)}</b></div>
    </div>
    <p class="picks-line"><small>Στόχος ${label(S.tgt)}${remain > 0 ? ` με το WR σου (${wrPct(base)})` : ""}</small> <b>${goalTxt(base, remain)}</b></p>
    <p class="picks-line"><small>Καλύτερα (≥${MIN_PICK_GAMES}g)</small> ${pick(byWr.slice(0, 3), true)}</p>
    <p class="picks-line"><small>Χειρότερα</small> ${pick(byWr.slice(Math.max(3, byWr.length - 3)).reverse())}</p>
    <div class="an-grid">
      <div class="scroll"><table class="num"><thead><tr>${head("name", "Champion")}${head("games", "G")}<th>W / L</th>${head("wr", "WR")}${head("kda", "KDA")}${head("goal", "Για στόχο", "Games · wins για τον στόχο αν παίζεις μόνο αυτόν, με το score (σίγουρο WR + δυναμικό soloQ)")}</tr></thead>
      <tbody>${champs.map(c => `<tr><td>${esc(c.name)}</td><td>${c.games}</td><td><small>${c.wins} / ${c.losses}</small></td><td style="color:${wrColor(c.wr)}">${wrPct(c.wr)}</td><td title="${kdaTxt(c.kda)} ανά game">${c.kdaRatio.toFixed(2)} ${kdaMarks(perfOf(c))}</td><td class="goal">${goal(c)}</td></tr>`).join("")}</tbody></table></div>
      <div class="lanes">${q.roles.length ? q.roles.map(r => `
        <div class="lane-row"><div class="top-l"><span>${esc(r.role)}</span><span><small>${r.games}g</small> <span style="color:${wrColor(r.wr)}">${wrPct(r.wr)}</span></span></div>
        <small>στόχος: ${goal(r)}</small>
        <div class="meter"><div style="width:${r.games / maxG * 100}%"></div></div></div>`).join("") : `<p class="empty">Χωρίς lanes</p>`}</div>
    </div>`;
  box.querySelectorAll("th[data-sort]").forEach(th => th.onclick = () => {
    const k = th.dataset.sort;
    anSortDir = anSortKey === k ? -anSortDir : k === "name" ? 1 : -1;
    anSortKey = k;
    renderAnalysis();
  });
}
// Τελευταία games από το import: W/L strip + λίστα (το τρέχον queue πρώτο, αλλιώς όλα)
function renderRecent() {
  const a = acc(), all = a.games?.length ? a.games : a.profile?.matches || [], box = $("recent");
  if (!all.length) { box.innerHTML = `<p class="empty">Δεν υπάρχουν games ακόμα. Κάνε import.</p>`; return; }
  const re = S.q === "flex" ? /flex/i : /solo/i;
  const inQAll = all.filter(m => re.test(m.queue || ""));
  const inQ = inQAll.slice(0, 20);
  const list = inQ.length ? inQ : all.slice(0, 20);
  const cls = { win: "w", loss: "l", remake: "r" }, ch = { win: "W", loss: "L", remake: "–" };
  const real = list.filter(m => m.result !== "remake"), wn = real.filter(m => m.result === "win").length;
  box.innerHTML = `
    <div class="strip" title="Νεότερο αριστερά">${list.map(m => `<i class="${cls[m.result]}">${ch[m.result]}</i>`).join("")}</div>
    <p><small>${inQ.length ? QUEUE_LABELS[S.q] : "Όλα τα queues"} · τελευταία ${list.length}: ${wn}W / ${real.length - wn}L${inQAll.length > list.length ? ` · ${inQAll.length} games στο ιστορικό` : ""}</small></p>
    <div class="games">${list.map(m => `
      <div class="g g-${m.result}"><span class="c">${esc(m.champion)}<small>${kdaTxt(m.kda)}${m.csMin != null ? ` · ${m.csMin} cs/m` : ""}</small></span>
      <small>${inQ.length ? "" : esc(m.queue)}</small>
      <b class="${m.lp > 0 ? "pos" : m.lp < 0 ? "neg" : ""}">${m.lp ? (m.lp > 0 ? "+" : "") + m.lp : ""}</b></div>`).join("")}</div>`;
}
var analysisReady = true; // var: το render() τρέχει πριν από αυτή τη γραμμή
renderAnalysis();

// ---- Streaks / tilt ----
function renderStreak() {
  const g = (S.glog || []).map(x => x.win);
  let n = 0;
  for (let i = g.length - 1; i >= 0 && g[i] === g[g.length - 1]; i--) n++;
  const tiltN = Math.max(1, S.tiltN || 3);
  const el = $("streak");
  $("tiltN").value = tiltN;
  if (!g.length) {
    // Χωρίς games στο session: streak από τα πρόσφατα games του import
    const rm = recentMatches();
    let k = 0;
    for (const m of rm) { if (m.result === rm[0].result) k++; else break; }
    if (!rm.length) { el.textContent = "-"; el.style.color = ""; $("tilt").textContent = ""; return; }
    const w0 = rm[0].result === "win";
    el.innerHTML = `${k} ${w0 ? "W" : "L"} στη σειρά <small>(από το import)</small>`;
    el.style.color = w0 ? "var(--win)" : "var(--loss)";
    $("tilt").textContent = !w0 && k >= tiltN ? `⚠ ${k} losses στη σειρά. Κάνε διάλειμμα.` : "";
    return;
  }
  const win = g[g.length - 1];
  el.textContent = `${n} ${win ? "W" : "L"} στη σειρά`;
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
// Το Monte Carlo τρέχει εκτός του click (και μόνο αν άλλαξαν οι παράμετροι), για να μένει γρήγορο το +Win/+Loss
var probKey = "", probT; // var: χρησιμοποιείται ήδη στο πρώτο render()
function scheduleProb(remain, wr, N) {
  if (remain <= 0) { probKey = ""; $("simProb").textContent = "100%"; return; }
  const key = [S.cur, S.tgt, wr, N, S.gain, S.loss, S.shield, S.landing].join();
  if (key === probKey) return;
  probKey = key;
  clearTimeout(probT);
  probT = setTimeout(() => { $("simProb").textContent = Math.round(reachProb(S.cur, S.tgt, wr, N) * 100) + "%"; }, 120);
}
// Πίνακας «Wins ανά winrate»: πιθανότητα να πιάσεις τον στόχο σε N games με shields και πτώση tier (Monte Carlo).
// Τρέχει μόνο όταν ο πίνακας είναι ανοιχτός, εκτός του click, και μόνο αν άλλαξαν οι παράμετροι.
var tblProbKey = "", tblProbT;
function fillTableProbs() {
  if (!$("dTable").open) return;
  const N = Math.max(1, Math.floor(+$("simN").value) || 20);
  $("tblProbH").textContent = `Πιθανότητα σε ${N}`;
  const key = [S.cur, S.tgt, N, S.gain, S.loss, S.shield, S.landing].join();
  if (key === tblProbKey) return;
  tblProbKey = key;
  clearTimeout(tblProbT);
  tblProbT = setTimeout(() => document.querySelectorAll("#tbl td.tp").forEach(td => {
    td.textContent = S.tgt <= S.cur ? "100%" : Math.round(reachProb(S.cur, S.tgt, +td.dataset.wr / 100, N, 800) * 100) + "%";
  }), 60);
}
$("dTable").addEventListener("toggle", fillTableProbs);
$("simN").addEventListener("change", () => { tblProbKey = ""; fillTableProbs(); });
function simWr() {
  const v = $("simWr").value;
  if (v !== "") return Math.min(100, Math.max(0, +v)) / 100;
  return heroWr().p;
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
  $("simProbLbl").textContent = `Πιθανότητα σε ${N} games`;
  scheduleProb(remain, wr, N);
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
  ctx.strokeStyle = "#c8aa6e"; ctx.fillStyle = "#7f889a"; ctx.font = "11px system-ui"; ctx.lineWidth = 2;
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
// Sparkline του session (SVG, χωρίς canvas): LP μετά από κάθε game
function renderSpark() {
  const g = (S.glog || []).filter(x => x.cur != null).slice(-Math.max(0, S.w + S.l));
  const start = S.cur - (S.net || 0);
  const v = [start, ...g.map(x => x.cur)];
  const svg = $("spark");
  if (v.length < 2) { svg.innerHTML = ""; return; }
  const lo = Math.min(...v), hi = Math.max(...v), H = 40, W = 200;
  const y = x => hi === lo ? H / 2 : H - 3 - (x - lo) / (hi - lo) * (H - 6);
  svg.innerHTML = `<line x1="0" x2="${W}" y1="${y(start)}" y2="${y(start)}"/><polyline points="${v.map((x, i) => `${i / (v.length - 1) * W},${y(x)}`).join(" ")}"/>`;
}
function renderChart() {
  if (!$("dHist").open) return;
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
    `<tr><td>${x.date.slice(0, 10)}</td><td class="pos">${x.w}W</td><td class="neg">${x.l}L</td><td>${x.dodges || 0}</td><td style="color:${x.net < 0 ? "var(--loss)" : "var(--win)"}">${x.net > 0 ? "+" : ""}${x.net}</td><td>${label(x.cur)}</td></tr>`);
  $("sessions").innerHTML = rows.join("") || "<tr><td colspan='6'><small>Δεν υπάρχουν ακόμα sessions. Αποθηκεύονται όταν πατάς Reset session.</small></td></tr>";
}
function renderExtras(remain) {
  renderStreak(); renderSim(); renderSpark();
  if ($("dHist").open) { renderSessions(); renderChart(); }
}

$("dHist").addEventListener("toggle", () => { if ($("dHist").open) { renderSessions(); renderChart(); } });

// ---- Export / Import ----
// ---- Αυτόματο backup σε αρχείο του υπολογιστή (File System Access API, Chrome/Edge) ----
// Διαλέγεις μία φορά αρχείο. Μετά από κάθε import γράφεται εκεί όλο το backup. Το handle κρατιέται στο IndexedDB.
const FS_OK = typeof window.showSaveFilePicker === "function";
const idb = (mode, fn) => new Promise((res, rej) => {
  const r = indexedDB.open("league-calc", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onsuccess = () => { const tx = r.result.transaction("kv", mode), st = tx.objectStore("kv"), q = fn(st); tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); };
  r.onerror = () => rej(r.error);
});
const getBackupHandle = () => FS_OK ? idb("readonly", st => st.get("backupFile")).catch(() => null) : Promise.resolve(null);
async function writeBackupTo(h, ask) {
  let perm = await h.queryPermission?.({ mode: "readwrite" });
  if (perm !== "granted" && ask) perm = await h.requestPermission?.({ mode: "readwrite" });
  if (perm !== "granted") return false;
  const w = await h.createWritable();
  await w.write(JSON.stringify(buildBackup()));
  await w.close();
  try { localStorage.setItem("lolLastBackup", String(Date.now())); } catch {}
  return true;
}
async function chooseBackupFile() {
  if (!FS_OK) return toast("Ο browser δεν το υποστηρίζει (θέλει Chrome ή Edge). Χρησιμοποίησε το «Backup όλων».", true);
  try {
    const h = await window.showSaveFilePicker({ suggestedName: "league-calc-backup.json", types: [{ description: "JSON", accept: { "application/json": [".json"] } }] });
    await idb("readwrite", st => st.put(h, "backupFile"));
    await writeBackupTo(h, true);
    toast(`Αυτόματο backup στο «${h.name}» μετά από κάθε import.`);
  } catch (e) { if (e.name !== "AbortError") toast("Δεν έγινε: " + e.message, true); }
}
// Καλείται μετά από κάθε import (το paste μετράει ως ενέργεια χρήστη, οπότε μπορεί να ζητήσει άδεια)
async function autoBackup() {
  try { const h = await getBackupHandle(); if (h && !(await writeBackupTo(h, true))) toast("Το αυτόματο backup θέλει ξανά άδεια: Summoners → Αυτόματο backup.", true); } catch {}
}

// Backup όλων των summoners (accounts + stats + calc state) σε ένα αρχείο
function exportBackup() {
  save(); saveAccounts();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(buildBackup())], { type: "application/json" }));
  a.download = `league-calc-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  try { localStorage.setItem("lolLastBackup", String(Date.now())); } catch {}
}
// Δέχεται backup όλων ή το παλιό export ενός account (μπαίνει στο τρέχον account)
async function importBackupFile(f) {
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d?.app === "league-calc") {
      const n = Object.keys(JSON.parse(d.data[ACC_KEY] || "{}").accounts || {}).filter(k => k !== "manual").length;
      if (!confirm(`Επαναφορά backup από ${(d.date || "").slice(0, 10)} με ${n} summoners; Τα τωρινά δεδομένα θα αντικατασταθούν.`)) return;
      restoreBackup(d);
    } else {
      if (typeof d !== "object" || d === null || !("cur" in d || "queues" in d)) throw new Error("bad");
      if (!confirm(`Παλιό export ενός account: να μπει στο «${acc().label}»;`)) return;
      localStorage.setItem(KEY, JSON.stringify(d));
    }
    location.reload();
  } catch { toast("Μη έγκυρο αρχείο backup.", true); }
}
$("export").onclick = exportBackup;
$("import").addEventListener("change", e => importBackupFile(e.target.files[0]));

// ---- PWA: άνοιγμα σαν εφαρμογή και offline (μόνο σε https ή localhost) ----
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

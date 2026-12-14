// ---- Συνήθειες & duo: πότε και με ποιους κερδίζεις ----
// Από το μόνιμο ιστορικό games (κάθε import προσθέτει τα νέα, χωρίς διπλά) και το «Recently played with» του προφίλ.

const DAYS = ["Κυρ", "Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ"];
const BLOCKS = [["Νύχτα", 0, 6], ["Πρωί", 6, 12], ["Απόγευμα", 12, 18], ["Βράδυ", 18, 24]];
const SESSION_GAP = 2 * 3600e3; // πάνω από 2 ώρες χωρίς game = νέο session
const HAB_MIN = 5;              // games για να δείξουμε WR σε μια κατηγορία

// Στατιστικά συνηθειών για μια λίστα games (νεότερο πρώτο)
function habitStats(games) {
  const g = games.filter(m => m.result !== "remake");
  const timed = g.filter(m => m.ts).slice().sort((a, b) => a.ts - b.ts); // παλαιότερο πρώτο
  const bucket = () => ({ w: 0, n: 0 });
  const add = (b, m) => { b.n++; if (m.result === "win") b.w++; };
  const days = DAYS.map(bucket), blocks = BLOCKS.map(bucket), order = [bucket(), bucket(), bucket(), bucket()];
  const after = { win: bucket(), loss1: bucket(), loss2: bucket() };
  let prev = null, idx = 0, lossRun = 0, sessions = 0;
  const dayset = new Set();
  for (const m of timed) {
    const d = new Date(m.ts), h = d.getHours();
    add(days[d.getDay()], m);
    add(blocks[BLOCKS.findIndex(([, a, b]) => h >= a && h < b)], m);
    dayset.add(d.toDateString());
    const newSession = !prev || m.ts - prev.ts > SESSION_GAP;
    if (newSession) { idx = 0; lossRun = 0; sessions++; }
    add(order[Math.min(idx, 3)], m);
    // Τι έγινε στο αμέσως επόμενο game μέσα στο ίδιο session, ανάλογα με το προηγούμενο αποτέλεσμα
    if (!newSession && prev) add(lossRun >= 2 ? after.loss2 : lossRun === 1 ? after.loss1 : after.win, m);
    lossRun = m.result === "loss" ? lossRun + 1 : 0;
    idx++; prev = m;
  }
  const all = bucket(); g.forEach(m => add(all, m));
  return { all, days, blocks, order, after, n: g.length, timed: timed.length, sessions, perDay: dayset.size ? timed.length / dayset.size : null, from: timed[0]?.ts, to: timed[timed.length - 1]?.ts };
}
const wrOf = b => (b.n ? b.w / b.n : null);

function habRow(label, b, base, maxN) {
  const wr = wrOf(b), ok = b.n >= HAB_MIN;
  return `<div class="hab-row"><span>${label}</span>
    <span class="meter"><div style="width:${maxN ? b.n / maxN * 100 : 0}%"></div></span>
    <small>${b.n}g</small>
    <b style="${ok && wr != null ? `color:${wrColor(wr)}` : ""}">${b.n ? (ok ? wrPct(wr) : `<small>${b.w}-${b.n - b.w}</small>`) : "-"}</b>
    <small class="${ok && wr != null ? (wr - base >= 0.03 ? "pos" : wr - base <= -0.03 ? "neg" : "") : ""}">${ok && wr != null ? (wr >= base ? "+" : "−") + Math.abs((wr - base) * 100).toFixed(1) : ""}</small></div>`;
}

// Συμπεράσματα σε μία γραμμή το καθένα (και για το coach)
function habitInsights(h) {
  const base = wrOf(h.all) ?? 0.5, out = [];
  const best = (list, names) => list.map((b, i) => ({ b, i })).filter(x => x.b.n >= HAB_MIN).sort((x, y) => wrOf(y.b) - wrOf(x.b));
  const d = best(h.days), bl = best(h.blocks);
  if (d.length >= 2 && wrOf(d[0].b) - wrOf(d[d.length - 1].b) >= 0.1) out.push({ cls: "", txt: `Καλύτερη μέρα: <b>${DAYS[d[0].i]}</b> ${wrPct(wrOf(d[0].b))} · χειρότερη: ${DAYS[d[d.length - 1].i]} ${wrPct(wrOf(d[d.length - 1].b))}` });
  if (bl.length >= 2 && wrOf(bl[0].b) - wrOf(bl[bl.length - 1].b) >= 0.08) out.push({ cls: "", txt: `Καλύτερη ώρα: <b>${BLOCKS[bl[0].i][0]}</b> ${wrPct(wrOf(bl[0].b))} · χειρότερη: ${BLOCKS[bl[bl.length - 1].i][0]} ${wrPct(wrOf(bl[bl.length - 1].b))}` });
  const t = h.after.loss2;
  if (t.n >= HAB_MIN && wrOf(t) <= base - 0.05) out.push({ cls: "bad", tilt: true, txt: `Μετά από 2+ losses στη σειρά: <b>${wrPct(wrOf(t))}</b> (${t.n} games). Σταμάτα μετά το 2ο loss.` });
  else if (t.n >= HAB_MIN) out.push({ cls: "good", txt: `Μετά από 2+ losses κρατάς ${wrPct(wrOf(t))} (${t.n} games), δεν φαίνεται tilt.` });
  const late = h.order[3];
  if (late.n >= HAB_MIN && wrOf(late) <= base - 0.05) out.push({ cls: "bad", txt: `Από το 4ο game της ημέρας και μετά: <b>${wrPct(wrOf(late))}</b> (${late.n}). Τα πολλά games στη σειρά σού κοστίζουν.` });
  return out;
}

function renderHabits() {
  const box = $("habits");
  if (!box) return;
  const games = queueGames(true), h = habitStats(games), base = wrOf(h.all) ?? 0.5;
  const a = acc(), pw = a.profile?.playedWith?.[QMAP[S.q]] || [];
  const parts = [];
  if (!h.timed) parts.push(`<p class="empty">Χρειάζονται games με ώρα: κάνε paste το προφίλ σου. Κάθε paste προσθέτει τα νέα games στο ιστορικό (τα ίδια games δεν μετράνε δύο φορές), οπότε όσο περισσότερα paste τόσο πιο αξιόπιστα τα νούμερα.</p>`);
  else {
    const ins = habitInsights(h);
    const span = h.from ? `${new Date(h.from).toLocaleDateString("el-GR")} – ${new Date(h.to).toLocaleDateString("el-GR")}` : "";
    parts.push(`<div class="an-top">
      <div><span class="lbl">Games στο ιστορικό</span><b>${h.n}</b> <small>${span}</small></div>
      <div><span class="lbl">WR</span><b style="color:${wrColor(base)}">${wrPct(base)}</b></div>
      <div><span class="lbl">Sessions</span><b>${h.sessions}</b></div>
      <div><span class="lbl">Games ανά μέρα παιχνιδιού</span><b>${h.perDay == null ? "-" : h.perDay.toFixed(1)}</b></div>
    </div>`);
    if (ins.length) parts.push(`<ul class="insights">${ins.map(x => `<li class="${x.cls}">${x.txt}</li>`).join("")}</ul>`);
    const mx = l => Math.max(1, ...l.map(b => b.n));
    parts.push(`<div class="hab-grid">
      <div><h3>Μέρα</h3>${[1, 2, 3, 4, 5, 6, 0].map(i => habRow(DAYS[i], h.days[i], base, mx(h.days))).join("")}</div>
      <div><h3>Ώρα</h3>${h.blocks.map((b, i) => habRow(`${BLOCKS[i][0]} <small>${BLOCKS[i][1]}-${BLOCKS[i][2]}</small>`, b, base, mx(h.blocks))).join("")}
        <h3>Game της ημέρας</h3>${h.order.map((b, i) => habRow(i < 3 ? `${i + 1}ο` : "4ο+", b, base, mx(h.order))).join("")}</div>
      <div><h3>Μετά από</h3>${habRow("win", h.after.win, base, mx(Object.values(h.after)))}${habRow("1 loss", h.after.loss1, base, mx(Object.values(h.after)))}${habRow("2+ losses", h.after.loss2, base, mx(Object.values(h.after)))}
        <p><small>Το επόμενο game μέσα στο ίδιο session (κενό έως 2 ώρες).</small></p></div>
    </div>`);
  }
  // Duo: «Recently played with» της σεζόν για αυτό το queue
  if (pw.length) {
    const qwr = (() => { const r = a.profile?.ranked?.[S.q]; return r && r.w + r.l ? r.w / (r.w + r.l) : base; })();
    parts.push(`<h3>Με ποιους παίζεις (σεζόν, ${QUEUE_LABELS[S.q]})</h3>
      <table class="num duo-t"><thead><tr><th>Μαζί με</th><th>Rank</th><th>Games</th><th>WR μαζί</th><th>vs WR σου</th></tr></thead><tbody>
      ${pw.map(f => { const d = f.wr - qwr, ok = f.games >= 10; return `<tr><td>${esc(f.name)}</td><td><small>${esc(f.rank || "-")}</small></td><td>${f.games}</td>
        <td style="${ok ? `color:${wrColor(f.wr)}` : ""}">${wrPct(f.wr)}</td><td class="${ok ? (d >= 0.03 ? "pos" : d <= -0.03 ? "neg" : "") : ""}">${ok ? (Math.abs(d) < 0.0005 ? "±" : d > 0 ? "+" : "−") + Math.abs(d * 100).toFixed(1) : "<small>λίγα games</small>"}</td></tr>`; }).join("")}
      </tbody></table><p><small>Από το «Recently played with» του leagueofgraphs (σεζόν). Το «vs WR σου» είναι η διαφορά από το συνολικό σου WR στο ${QUEUE_LABELS[S.q]} (${wrPct(qwr)}).</small></p>`);
  }
  box.innerHTML = parts.join("");
}
renderHabits();
if (typeof renderCoach === "function") renderCoach();

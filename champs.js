// ---- Champion pool: paste του source της σελίδας «Champions» του leagueofgraphs ----
// Αποθηκεύεται στο account (DB.accounts[id].champs) και δίνει συμπεράσματα για τον στόχο:
// ποιος champion σε ανεβάζει πιο γρήγορα, ποιοι σε κρατάνε πίσω, πόσο κοστίζουν τα picks με λίγα games.

const POOL_MIN = 10;          // games για να βγει συμπέρασμα για έναν champion
const POOL_QMAP = { solo: "soloqueue", flex: "flex" };
let poolSort = "games", poolDir = -1;

function importChampions(html) {
  const p = parseChampions(html);
  if (!p.name) throw new Error("δεν βρέθηκε όνομα summoner στη σελίδα champions");
  const total = Object.values(p.queues).reduce((s, l) => s + l.length, 0);
  if (!total) throw new Error("δεν βρέθηκαν champions· επικόλλησε όλο το source της σελίδας Champions");
  const id = `${p.name}#${p.tag}@${p.region}`.toLowerCase();
  const label = `${p.name}#${p.tag}` + (p.region ? ` (${p.region.toUpperCase()})` : "");
  const queues = Object.fromEntries(Object.entries(p.queues).filter(([, l]) => l.length));
  save();
  DB.accounts[id] = { ...(DB.accounts[id] || newAccount(id, label)), id, label, champs: { queues, stamp: Date.now() } };
  DB.active = id;
  saveAccounts();
  return { label, solo: queues.soloqueue?.length || 0, flex: queues.flex?.length || 0 };
}

// WR «διορθωμένο» προς τον μέσο όρο σου: με λίγα games μένει κοντά στο base, με πολλά πλησιάζει το πραγματικό
const adjWr = (c, base) => adjWrOf(c.wins, c.games, base);
const lpPerGame = wr => wr * S.gain - (1 - wr) * S.loss;
const signed = (x, d = 0) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(d);

function poolRows(list) {
  const games = list.reduce((s, c) => s + c.games, 0), wins = list.reduce((s, c) => s + (c.wins || 0), 0);
  const base = games ? wins / games : 0.5, remain = S.tgt - S.cur;
  const avgOf = k => { const l = list.filter(c => c[k] != null && c.games); const g = l.reduce((s, c) => s + c.games, 0); return g ? l.reduce((s, c) => s + c[k] * c.games, 0) / g : null; };
  const avg = { cs: avgOf("csMin"), gold: avgOf("goldMin"), kda: avgOf("kdaRatio") };
  const prof = kdaProfile(list);
  const rows = list.filter(c => c.wr != null).map(c => {
    const kp = kdaPerf(c, prof);
    // adj = αναμενόμενο WR (για τα games για στόχο), score = σίγουρο WR + δυναμικό (για την κατάταξη)
    const sc = champScore(c.wins || 0, c.games, base, c.name, kp.perf), a = sc.adj, lp = lpPerGame(sc.score);
    const n = needFor(sc.score, remain), need = n ? n.games : null; // με το score: ίδιο νούμερο με την κατάταξη
    const tag = c.games >= POOL_MIN
      ? (sc.score >= base + 0.01 && lp > 0 ? "good" : a <= base - 0.03 ? "bad" : "mid")
      : (c.games >= 3 && c.wr >= 0.6 ? "try" : "few");
    return { ...c, adj: a, lb: sc.lb, pot: sc.pot, perf: kp.perf, pros: kp.pros, cons: kp.cons, score: sc.score, arch: sc.arch, lp, need, needW: n ? n.wins : null, tag, seasonLp: c.games * lpPerGame(c.wr) };
  });
  return { rows, base, games, avg, remain, prof };
}

const POOL_TAGS = { good: ["Για climb", "good"], mid: ["Σταθερός", "mid"], bad: ["Σε ρίχνει", "bad"], try: ["Αξίζει δοκιμή", "try"], few: ["Λίγα games", "few"] };

// «KDA 8.4/7/9.7: + πολλά assists · − πολλά deaths»
const kdaTxt2 = c => c.kda && (c.pros?.length || c.cons?.length)
  ? ` <small>KDA ${c.kda.k}/${c.kda.d}/${c.kda.a}: ${[...c.pros.map(x => `<span class="pos">+ ${x}</span>`), ...c.cons.map(x => `<span class="neg">− ${x}</span>`)].join(" · ")}</small>` : "";
function poolInsights({ rows, base, games, remain, prof }) {
  const out = [], name = c => `<b>${esc(c.name)}</b>`;
  const ok = rows.filter(c => c.games >= 5).sort((a, b) => b.score - a.score);
  const best = ok[0];
  if (best) {
    const tgt = remain <= 0 ? "ο στόχος έχει ήδη επιτευχθεί"
      : best.need == null ? "αλλά ούτε με αυτόν ανεβαίνεις με τα τωρινά LP/game"
      : `στόχος (${label(S.tgt)}) σε <b>~${best.need} games · ${best.needW} wins</b> αν παίζεις μόνο αυτόν`;
    const nb = needFor(base, remain);
    if (remain > 0) out.push(`<li>Με το συνολικό WR σου (${wrPct(base)}) ο στόχος θέλει <b>${nb ? `~${nb.games} games · ${nb.wins} wins` : "∞ (δεν ανεβαίνεις)"}</b>.</li>`);
    out.push(`<li class="good">Καλύτερος για climb: ${name(best)} (${best.games}g, ${wrPct(best.wr)}, ${ARCH[best.arch].name}) → σίγουρο WR <b>${wrPct(best.lb)}</b>${best.pot ? ` ${signed(best.pot * 100, 1)}% δυναμικό` : ""}${best.perf ? ` ${signed(best.perf * 100, 1)}% KDA` : ""}, ${tgt}.${kdaTxt2(best)}</li>`);
    const alt = ok.slice(1, 3).filter(c => c.lp > 0);
    if (alt.length) out.push(`<li>Επόμενες επιλογές: ${alt.map(c => `${name(c)} <small>score ${wrPct(c.score)}</small>${c.need ? ` (~${c.need}g · ${c.needW}W)` : ""}`).join(" · ")}.</li>`);
    const hot = rows.filter(c => c.games >= 5 && c.games < 40 && c.wr - c.lb > 0.08 && c.wr > best.wr).sort((a, b) => b.wr - a.wr)[0];
    if (hot) out.push(`<li>${name(hot)} έχει ${wrPct(hot.wr)} αλλά μόνο ${hot.games} games: σίγουρο WR ${wrPct(hot.lb)}. Με περισσότερα games θα φανεί αν κρατιέται.</li>`);
  }
  const bad = rows.filter(c => c.tag === "bad").sort((a, b) => a.seasonLp - b.seasonLp);
  if (bad.length) {
    const lost = bad.reduce((s, c) => s + Math.min(0, c.seasonLp), 0);
    out.push(`<li class="bad">Σε κρατάνε πίσω: ${bad.slice(0, 3).map(c => `${name(c)} ${wrPct(c.wr)} (${c.games}g)`).join(" · ")}${lost < 0 ? ` → περίπου ${signed(Math.round(lost))} LP στη σεζόν` : ""}.</li>`);
  }
  const few = rows.filter(c => c.games < 5), fg = few.reduce((s, c) => s + c.games, 0);
  if (fg >= 10) {
    const fw = few.reduce((s, c) => s + (c.wins || 0), 0) / fg;
    out.push(`<li class="${fw < base - 0.02 ? "bad" : ""}">Champions με λιγότερα από 5 games: ${few.length} champions, ${fg} games, WR <b>${wrPct(fw)}</b> (μέσος όρος σου ${wrPct(base)}).${fw < base - 0.02 ? " Τα «τυχαία» picks σού κοστίζουν." : ""}</li>`);
  }
  const top3 = rows.slice().sort((a, b) => b.games - a.games).slice(0, 3), t3 = top3.reduce((s, c) => s + c.games, 0);
  if (games) out.push(`<li>Τα 3 πιο παιγμένα (${top3.map(c => esc(c.name)).join(", ")}) είναι το <b>${Math.round(t3 / games * 100)}%</b> των games σου.</li>`);
  // KDA: ποιος champion παίζεται καλύτερα / χειρότερα από τον μέσο όρο σου (≥10 games)
  const kq = rows.filter(c => c.games >= POOL_MIN && c.kda && c.perf != null);
  const kBest = kq.slice().sort((a, b) => b.perf - a.perf)[0], kWorst = kq.slice().sort((a, b) => a.perf - b.perf)[0];
  if (kBest && kBest.perf > 0.002) out.push(`<li class="good">Καλύτερο KDA για τον ρόλο του: ${name(kBest)} ${(kBest.ratio ?? kBest.kdaRatio).toFixed(2)}${kdaTxt2(kBest)}</li>`);
  if (kWorst && kWorst !== kBest && kWorst.perf < -0.002) out.push(`<li class="bad">Χειρότερο KDA: ${name(kWorst)} ${(kWorst.ratio ?? kWorst.kdaRatio).toFixed(2)}${kdaTxt2(kWorst)}</li>`);
  const tries = rows.filter(c => c.tag === "try").sort((a, b) => b.wr - a.wr);
  if (tries.length) out.push(`<li class="try">Αξίζουν περισσότερα games: ${tries.slice(0, 3).map(c => `${name(c)} ${c.wins}-${c.games - c.wins}`).join(" · ")}.</li>`);
  return out.join("");
}

function renderPool() {
  renderCoach();
  const box = $("pool");
  if (!box) return;
  const ch = acc().champs, list = ch?.queues?.[POOL_QMAP[S.q]];
  $("poolMeta").textContent = ch ? `ενημέρωση ${new Date(ch.stamp).toLocaleDateString("el-GR")} · ${QUEUE_LABELS[S.q]}` : "";
  if (!list?.length) {
    box.innerHTML = `<p class="empty">${ch ? `Δεν υπάρχουν champions για ${QUEUE_LABELS[S.q]}.` : "Άνοιξε στο leagueofgraphs το tab <b>Champions</b> του προφίλ σου, Ctrl+U → Ctrl+A → Ctrl+C και πάτα Ctrl+V εδώ (ή στο Import)."}</p>`;
    return;
  }
  const d = poolRows(list), minG = +($("poolMin")?.value || 5);
  const keyFn = { name: c => c.name.toLowerCase(), games: c => c.games, wr: c => c.wr, adj: c => c.adj, lb: c => c.lb, score: c => c.score, arch: c => ARCH[c.arch].soloq, kda: c => c.perf ?? -1, cs: c => c.csMin ?? -1, gold: c => c.goldMin ?? -1, mastery: c => c.masteryPts ?? -1, rank: c => -(c.regionalRank ?? 1e9), lp: c => c.lp, need: c => -(c.need ?? 1e9) }[poolSort];
  const shown = d.rows.filter(c => c.games >= minG).sort((a, b) => { const x = keyFn(a), y = keyFn(b); return (x > y ? 1 : x < y ? -1 : b.games - a.games) * poolDir; });
  const rel = (v, a) => v == null || a == null ? "" : v >= a * 1.05 ? " hi" : v <= a * 0.95 ? " lo" : "";
  const th = (k, t, tip) => `<th data-ps="${k}"${tip ? ` title="${tip}"` : ""}>${t}${poolSort === k ? (poolDir < 0 ? " ▾" : " ▴") : ""}</th>`;
  const reg = (acc().id.split("@")[1] || "").toUpperCase();

  box.innerHTML = `
    <div class="an-top">
      <div><span class="lbl">Champions · games</span><b>${list.length} · ${d.games}</b></div>
      <div><span class="lbl">WR (όλοι οι champions)</span><b style="color:${wrColor(d.base)}">${wrPct(d.base)}</b></div>
      <div><span class="lbl">Με ≥${POOL_MIN} games</span><b>${d.rows.filter(c => c.games >= POOL_MIN).length}</b></div>
      <div><span class="lbl">Μέσο CS/min · Gold/min</span><b>${d.avg.cs == null ? "-" : d.avg.cs.toFixed(1)} · ${d.avg.gold == null ? "-" : Math.round(d.avg.gold)}</b></div>
    </div>
    <ul class="insights">${poolInsights(d)}</ul>
    <div class="scroll tall"><table class="num pool-t">
      <thead><tr>${th("name", "Champion")}<th></th>${th("games", "G")}${th("wr", "WR")}${th("adj", "Αναμ. WR", "Αναμενόμενο WR: διορθωμένο προς τον μέσο όρο σου όταν τα games είναι λίγα")}${th("lb", "Σίγουρο", "Κάτω όριο του αναμενόμενου WR: όσο λιγότερα games, τόσο χαμηλότερο")}${th("arch", "Τύπος", "Αρχέτυπο και δυναμικό στο soloQ (εκτίμηση, αλλάζει)")}${th("score", "Score", "Σίγουρο WR + δυναμικό soloQ: με αυτό γίνεται η κατάταξη")}${th("lp", "LP/game", "Με το score και τα τωρινά LP ανά win/loss")}${th("need", "Για στόχο", "Games · wins για τον στόχο αν παίζεις μόνο αυτόν, με το score (σίγουρο WR + δυναμικό)")}${th("kda", "K / D / A", "Μέσος όρος ανά game. +K/+A/+D = καλύτερα από τον μέσο όρο σου για τον ρόλο (πάνω από 8%) (λίγα deaths = +D), και % = επίδραση στο score")}${th("cs", "CS/m")}${th("gold", "Gold/m")}${th("mastery", "Mastery")}${th("rank", reg ? `${reg} rank` : "Rank")}</tr></thead>
      <tbody>${shown.map(c => `<tr>
        <td>${esc(c.name)}</td><td><span class="tag ${POOL_TAGS[c.tag][1]}">${POOL_TAGS[c.tag][0]}</span></td>
        <td>${c.games}</td><td style="color:${wrColor(c.wr)}">${wrPct(c.wr)}</td><td>${wrPct(c.adj)}</td><td>${wrPct(c.lb)}</td>
        <td class="arch"><select data-arch="${esc(c.name)}" title="${esc(ARCH[c.arch].tip)}">${Object.entries(ARCH).map(([k, v]) => `<option value="${k}"${k === c.arch ? " selected" : ""}>${v.name}</option>`).join("")}</select>${c.pot ? `<small class="${c.pot > 0 ? "pos" : "neg"}"> ${signed(c.pot * 100, 1)}%</small>` : ""}</td>
        <td class="score">${wrPct(c.score)}</td>
        <td class="${c.lp > 0 ? "pos" : "neg"}">${signed(c.lp, 1)}</td>
        <td class="goal">${d.remain <= 0 ? "✓" : c.need == null ? "∞" : `${c.need}g · ${c.needW}W`}</td>
        <td class="kda-c" title="${c.kda ? `${c.kda.k} / ${c.kda.d} / ${c.kda.a} ανά game${c.pros.length ? "\n+ " + c.pros.join(", ") : ""}${c.cons.length ? "\n− " + c.cons.join(", ") : ""}` : ""}">${c.kda ? `${c.kda.k}/${c.kda.d}/${c.kda.a}` : "-"} ${kdaMarks(c)}${c.perf ? `<small class="${c.perf > 0 ? "pos" : "neg"}"> ${signed(c.perf * 100, 1)}%</small>` : ""}</td>
        <td class="${rel(c.csMin, d.avg.cs).trim()}">${c.csMin ?? "-"}</td>
        <td class="${rel(c.goldMin, d.avg.gold).trim()}">${c.goldMin == null ? "-" : Math.round(c.goldMin)}</td>
        <td>${c.mastery == null ? "-" : `${c.mastery} <small>${Math.round((c.masteryPts || 0) / 1000)}k</small>`}</td>
        <td>${c.regionalRank == null ? "-" : c.regionalRank.toLocaleString("el-GR")}</td></tr>`).join("")}</tbody></table></div>
    <p><small>${shown.length} από ${list.length} champions (με ≥${minG} games). Αναμ. WR: τα λίγα games «τραβιούνται» προς τον μέσο όρο σου (${SHRINK_GAMES} games βάρος). Σίγουρο: το κάτω όριο του αναμενόμενου WR, άρα 70% σε 17 games μετράει λιγότερο από 56% σε 400. Τύπος: αρχέτυπο με δυναμικό soloQ (εκτίμηση, το αλλάζεις από τη λίστα). Η επίδρασή του μετράει ×${eloFactor(S.cur)} στο elo σου (×1.25 έως Gold, ×1 Plat-Emerald, ×0.8 Diamond, ×0.6 Master+). K/D/A: σύγκριση με τον μέσο όρο σου σε champions του ίδιου ρόλου (carries με carries, supports με supports). Το καλύτερο KDA ratio και τα λιγότερα deaths ανεβάζουν το score έως ±2%, και η επίδραση μεγαλώνει με τα games. Score = σίγουρο + δυναμικό + KDA, και με αυτό γίνεται η κατάταξη. «Για στόχο» (games · wins) με το score και τα τωρινά +${S.gain} / −${S.loss} LP. Στα KDA, CS, Gold: έντονο = πάνω από τον μέσο όρο σου, αχνό = κάτω.</small></p>`;
  box.querySelectorAll("th[data-ps]").forEach(t => t.onclick = () => {
    const k = t.dataset.ps;
    poolDir = poolSort === k ? -poolDir : k === "name" ? 1 : -1;
    poolSort = k;
    renderPool();
  });
}
// ---- Coach: μία γραμμή στην κορυφή με το «τι να κάνω σήμερα» ----
function renderCoach() {
  const box = $("coach");
  if (!box) return;
  const list = acc().champs?.queues?.[POOL_QMAP[S.q]] || queueData(S.q)?.champions || [];
  const items = [], name = c => `<b>${esc(c.name)}</b>`;
  if (list.length) {
    const d = poolRows(list);
    const good = d.rows.filter(c => c.games >= 5 && c.lp > 0).sort((a, b) => b.score - a.score).slice(0, 2);
    const bad = d.rows.filter(c => c.tag === "bad").sort((a, b) => a.adj - b.adj).slice(0, 2);
    if (good.length) items.push(`<span><span class="lbl">Παίξε</span>${good.map(c => `${name(c)} ${kdaMarks(c)} <small>${wrPct(c.score)} score${c.need ? ` · ${c.need}g` : ""}</small>`).join(" · ")}</span>`);
    if (bad.length) items.push(`<span><span class="lbl">Απόφυγε</span>${bad.map(c => `<span class="bad">${esc(c.name)}</span> <small>${wrPct(c.wr)}</small>`).join(" · ")}</span>`);
    const few = d.rows.filter(c => c.games < 5), fg = few.reduce((t, c) => t + c.games, 0);
    if (fg >= 10) { const fw = few.reduce((t, c) => t + (c.wins || 0), 0) / fg; if (fw < d.base - 0.02) items.push(`<span><span class="lbl">Blind picks</span><span class="bad">${wrPct(fw)}</span> <small>σε ${fg} games</small></span>`); }
  }
  const rm = recentMatches();
  if (rm.length) {
    const w = rm.filter(m => m.result === "win").length;
    items.push(`<span><span class="lbl">Φόρμα</span>${w}W ${rm.length - w}L <small>τελευταία ${rm.length}</small></span>`);
  }
  const g = (S.glog || []).map(x => x.win);
  let ls = 0;
  for (let i = g.length - 1; i >= 0 && g[i] === false; i--) ls++;
  if (!g.length) for (const m of rm) { if (m.result === "loss") ls++; else break; }
  if (ls >= Math.max(1, S.tiltN || 3)) items.push(`<span class="bad"><b>Διάλειμμα:</b> ${ls} losses στη σειρά</span>`);
  // Από το ιστορικό: αν μετά από 2+ losses το WR σου πέφτει, το coach το λέει όταν είσαι σε 2+ losses
  if (typeof habitStats === "function") {
    const hs = habitStats(queueGames(true)), t = hs.after.loss2, b = wrOf(hs.all) ?? 0.5;
    if (t.n >= HAB_MIN && wrOf(t) <= b - 0.05) items.push(`<span${ls >= 2 ? ' class="bad"' : ""}><span class="lbl">Μετά από 2 losses</span>${wrPct(wrOf(t))} <small>(${t.n}g)</small>${ls >= 2 ? " → σταμάτα τώρα" : ""}</span>`);
  }
  box.hidden = !items.length;
  box.innerHTML = items.join("");
}

$("poolMin").addEventListener("change", renderPool);
// Αλλαγή αρχέτυπου champion (κρατιέται για όλους τους summoners)
$("pool").addEventListener("change", e => {
  const n = e.target.dataset.arch;
  if (!n) return;
  if (e.target.value === CHAMP_ARCH[n]) delete TRAITS.over[n]; else TRAITS.over[n] = e.target.value;
  saveTraits(); render();
});
$("poolW").value = String(TRAITS.w); $("poolZ").value = String(TRAITS.z); $("poolK").value = String(TRAITS.kw);
$("poolK").addEventListener("change", () => { TRAITS.kw = +$("poolK").value; saveTraits(); render(); });
$("poolW").addEventListener("change", () => { TRAITS.w = +$("poolW").value; saveTraits(); render(); });
$("poolZ").addEventListener("change", () => { TRAITS.z = +$("poolZ").value; saveTraits(); render(); });
renderPool();

// ---- Σύγκριση summoners: 2+ accounts δίπλα-δίπλα σε όσα περισσότερα πεδία βγαίνουν από τα data ----
// Πηγές ανά account: calc state (rank, στόχος, LP/game, sessions), σελίδα προφίλ (queues, ρόλοι, πρόσφατα games),
// σελίδα Champions (pool, CS/Gold, mastery, rank ανά champion). Το καλύτερο ανά γραμμή τονίζεται.

const CMP_KEY = "lolCompare";
const CMP = Object.assign({ ids: [], q: "solo" }, (() => { try { return JSON.parse(localStorage.getItem(CMP_KEY)) || {}; } catch { return {}; } })());
const cmpSave = () => { try { localStorage.setItem(CMP_KEY, JSON.stringify(CMP)); } catch {} };

const QRE = { solo: /solo/i, flex: /flex/i };
const avg = (l, f) => { const v = l.map(f).filter(x => x != null && Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const wavg = (l, f) => { const v = l.filter(c => f(c) != null && c.games); const g = v.reduce((s, c) => s + c.games, 0); return g ? v.reduce((s, c) => s + f(c) * c.games, 0) / g : null; };

// Όλα τα μετρήσιμα ενός account για ένα queue
function cmpData(a, q) {
  const s = summaryOf(a, q);
  const st = a.id === DB.active ? (stash(), S) : calcStateOf(a.id);
  const qs = st ? (st.queues?.[q] || (st.q === q ? st : null)) : null;
  const pq = a.profile?.queues?.[QMAP[q]] || null;
  const ms = (a.profile?.matches || []).filter(m => QRE[q].test(m.queue || ""));
  const played = ms.filter(m => m.result !== "remake");
  const mw = played.filter(m => m.result === "win").length;
  let streak = 0;
  for (const m of played) { if (m.result === played[0].result) streak++; else break; }
  const pool = (a.champs?.queues?.[QMAP[q]] || pq?.champions || []).filter(c => c.games);
  const games = pool.reduce((t, c) => t + c.games, 0);
  const base = s.wr ?? (games ? pool.reduce((t, c) => t + (c.wins || 0), 0) / games : 0.5);
  const byG = pool.slice().sort((x, y) => y.games - x.games);
  const kprof = kdaProfile(pool);
  const ok = pool.filter(c => c.games >= 10).map(c => { const sc = champScore(c.wins || 0, c.games, base, c.name, kdaPerf(c, kprof).perf); return { ...c, adj: sc.adj, sc: sc.score }; });
  const bestC = ok.slice().sort((x, y) => y.sc - x.sc)[0] || null, worstC = ok.slice().sort((x, y) => x.adj - y.adj)[0] || null;
  const few = pool.filter(c => c.games < 5), fg = few.reduce((t, c) => t + c.games, 0);
  const roles = (pq?.roles || []).slice().sort((x, y) => y.games - x.games), rg = roles.reduce((t, r) => t + r.games, 0);
  const sessions = qs?.sessions || [];
  const gap = s.gain && s.loss ? (s.gain - s.loss) * (st?.coef || 20) : null;
  const need = s.need && !s.need.inf ? s.need : null;
  const champ = c => c ? `${c.name} <small>${c.games}g · ${wrPct(c.wr ?? c.wins / c.games)}</small>` : "-";
  return {
    // Ranked
    rank: s.cur, rankTxt: s.cur == null ? "-" : label(s.cur),
    games: s.w + s.l || null, wins: s.w || null, losses: s.l || null, wr: s.wr,
    gain: s.gain, loss: s.loss, net: s.gain && s.loss && s.wr != null ? s.wr * s.gain - (1 - s.wr) * s.loss : null,
    mmr: gap,
    tgt: s.tgt, tgtTxt: s.tgt == null ? "-" : label(s.tgt), toTgt: s.tgt != null && s.cur != null ? s.tgt - s.cur : null,
    needW: need?.wins ?? (s.need?.inf ? Infinity : null), needG: need?.games ?? (s.need?.inf ? Infinity : null),
    // Απόδοση (σελίδα προφίλ, όλη η σεζόν στο queue)
    kda: pq?.kda ? ratio(pq.kda) : null, kdaTxt: pq?.kda ? `${pq.kda.k} / ${pq.kda.d} / ${pq.kda.a}` : "-",
    k: pq?.kda?.k ?? null, d: pq?.kda?.d ?? null, a: pq?.kda?.a ?? null,
    csMin: wavg(pool, c => c.csMin) ?? a.profile?.csMin ?? null,
    goldMin: wavg(pool, c => c.goldMin),
    pentas: a.champs ? pool.reduce((t, c) => t + (c.pentas || 0), 0) : null,
    // Πρόσφατη φόρμα (τελευταία games του προφίλ σε αυτό το queue)
    recN: played.length || null, recWr: played.length ? mw / played.length : null, recTxt: played.length ? `${mw}W / ${played.length - mw}L` : "-",
    streak: played.length ? (played[0].result === "win" ? streak : -streak) : null,
    recKda: avg(played, m => m.kdaRatio), recCs: avg(played, m => m.csMin), recKp: avg(played, m => m.kp),
    recMin: avg(played, m => m.seconds ? m.seconds / 60 : null), recLp: ms.some(m => m.lp) ? ms.reduce((t, m) => t + (m.lp || 0), 0) : null,
    // Champion pool
    nChamps: pool.length || null, n10: pool.length ? ok.length : null,
    top3: games ? byG.slice(0, 3).reduce((t, c) => t + c.games, 0) / games : null,
    oneTrick: games && byG[0] ? byG[0].games / games : null,
    fewWr: fg >= 5 ? few.reduce((t, c) => t + (c.wins || 0), 0) / fg : null, fewG: fg || null,
    mostTxt: champ(byG[0]), bestTxt: champ(bestC), worstTxt: champ(worstC), bestSc: bestC?.sc ?? null,
    bestLp: bestC && s.gain && s.loss ? bestC.sc * s.gain - (1 - bestC.sc) * s.loss : null,
    mastery: a.champs ? Math.max(0, ...pool.map(c => c.masteryPts || 0)) || null : null,
    masteryTxt: (() => { const c = a.champs ? pool.slice().sort((x, y) => (y.masteryPts || 0) - (x.masteryPts || 0))[0] : null; return c?.masteryPts ? `${c.name} <small>M${c.mastery} · ${Math.round(c.masteryPts / 1000)}k</small>` : "-"; })(),
    regRank: a.champs ? Math.min(Infinity, ...pool.map(c => c.regionalRank || Infinity)) : null,
    regRankTxt: (() => { const c = a.champs ? pool.filter(c => c.regionalRank).sort((x, y) => x.regionalRank - y.regionalRank)[0] : null; return c ? `${c.name} <small>#${c.regionalRank.toLocaleString("el-GR")}</small>` : "-"; })(),
    // Ρόλοι
    roleTxt: roles[0] ? `${roles[0].role} <small>${Math.round(roles[0].games / Math.max(1, rg) * 100)}%</small>` : "-",
    roleWr: roles[0]?.wr ?? null,
    role2Txt: roles[1] ? `${roles[1].role} <small>${Math.round(roles[1].games / Math.max(1, rg) * 100)}% · ${wrPct(roles[1].wr)}</small>` : "-",
    // Sessions (από το calc)
    nSess: sessions.length || null, sessLp: sessions.length ? sessions.reduce((t, x) => t + (x.net || 0), 0) : null,
    sessAvg: sessions.length ? sessions.reduce((t, x) => t + (x.net || 0), 0) / sessions.length : null,
    sessWr: (() => { const w = sessions.reduce((t, x) => t + x.w, 0), l = sessions.reduce((t, x) => t + x.l, 0); return w + l ? w / (w + l) : null; })(),
    updated: Math.max(a.profile?.stamp || 0, a.champs?.stamp || 0) || null,
    _pool: pool,
  };
}

// better: 1 = μεγαλύτερο καλύτερο, -1 = μικρότερο καλύτερο, 0 = χωρίς σύγκριση
// Στρογγυλοποίηση πριν τη σύγκριση, ώστε 0.5185 και 0.51851851 να μετράνε ως ισοπαλία
const cmpRound = x => x == null || !Number.isFinite(x) ? x : Math.round(x * 1000) / 1000;
const f1 = x => x == null ? "-" : x.toFixed(1), f2 = x => x == null ? "-" : x.toFixed(2), pc = x => x == null ? "-" : wrPct(x);
const sg = (x, d = 0) => x == null ? "-" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(d);
const inf = (x, f = String) => x == null ? "-" : x === Infinity ? "∞" : f(x);
const CMP_ROWS = [
  ["Ranked"],
  ["Rank", d => d.rankTxt, d => d.rank, 1],
  ["Games σεζόν", d => d.games ?? "-", d => d.games, 0],
  ["W / L", d => d.games ? `<span class="pos">${d.wins}</span> / <span class="neg">${d.losses}</span>` : "-", null, 0],
  ["Winrate", d => pc(d.wr), d => d.wr, 1],
  ["LP ανά win", d => d.gain ? "+" + d.gain : "-", d => d.gain, 1],
  ["LP ανά loss", d => d.loss ? "−" + d.loss : "-", d => d.loss, -1],
  ["LP ανά game (με το WR)", d => sg(d.net, 1), d => d.net, 1],
  ["MMR vs rank (εκτίμηση)", d => d.mmr == null ? "-" : sg(d.mmr) + " LP", d => d.mmr, 1],
  ["Στόχος", d => d.tgtTxt, null, 0],
  ["LP ως τον στόχο", d => d.toTgt ?? "-", d => d.toTgt, -1],
  ["Wins για στόχο", d => inf(d.needW), d => d.needW, -1],
  ["Games για στόχο", d => inf(d.needG), d => d.needG, -1],
  ["Απόδοση σεζόν"],
  ["KDA", d => d.kdaTxt, null, 0],
  ["KDA ratio", d => f2(d.kda), d => d.kda, 1],
  ["Kills / game", d => f1(d.k), d => d.k, 1],
  ["Deaths / game", d => f1(d.d), d => d.d, -1],
  ["Assists / game", d => f1(d.a), d => d.a, 1],
  ["CS / min", d => f1(d.csMin), d => d.csMin, 1],
  ["Gold / min", d => d.goldMin == null ? "-" : Math.round(d.goldMin), d => d.goldMin, 1],
  ["Pentakills", d => d.pentas ?? "-", d => d.pentas, 1],
  ["Πρόσφατη φόρμα"],
  ["Τελευταία games", d => d.recTxt, null, 0],
  ["WR πρόσφατα", d => pc(d.recWr), d => d.recWr, 1],
  ["Streak", d => d.streak == null ? "-" : d.streak > 0 ? `<span class="pos">${d.streak}W</span>` : `<span class="neg">${-d.streak}L</span>`, d => d.streak, 1],
  ["LP πρόσφατα (όπου φαίνεται)", d => sg(d.recLp), d => d.recLp, 1],
  ["KDA πρόσφατα", d => f2(d.recKda), d => d.recKda, 1],
  ["CS / min πρόσφατα", d => f1(d.recCs), d => d.recCs, 1],
  ["Kill participation", d => d.recKp == null ? "-" : Math.round(d.recKp * 100) + "%", d => d.recKp, 1],
  ["Μέση διάρκεια game", d => d.recMin == null ? "-" : Math.round(d.recMin) + "′", null, 0],
  ["Champion pool"],
  ["Champions που έπαιξε", d => d.nChamps ?? "-", null, 0],
  ["Με ≥10 games", d => d.n10 ?? "-", null, 0],
  ["Πιο παιγμένος", d => d.mostTxt, null, 0],
  ["% games στον πιο παιγμένο", d => pc(d.oneTrick), null, 0],
  ["% games στους top 3", d => pc(d.top3), null, 0],
  ["Καλύτερος για climb (score)", d => d.bestTxt, d => d.bestSc, 1],
  ["LP/game με τον καλύτερο", d => sg(d.bestLp, 1), d => d.bestLp, 1],
  ["Χειρότερος (≥10g)", d => d.worstTxt, null, 0],
  ["WR σε champions με <5 games", d => d.fewWr == null ? "-" : `${pc(d.fewWr)} <small>${d.fewG}g</small>`, d => d.fewWr, 1],
  ["Μεγαλύτερο mastery", d => d.masteryTxt, d => d.mastery, 1],
  ["Καλύτερο rank σε champion (region)", d => d.regRankTxt, d => d.regRank === Infinity ? null : d.regRank, -1],
  ["Ρόλοι"],
  ["Κύριος ρόλος", d => d.roleTxt, null, 0],
  ["WR στον κύριο ρόλο", d => pc(d.roleWr), d => d.roleWr, 1],
  ["Δεύτερος ρόλος", d => d.role2Txt, null, 0],
  ["Sessions (από το site)"],
  ["Sessions", d => d.nSess ?? "-", null, 0],
  ["WR στα sessions", d => pc(d.sessWr), d => d.sessWr, 1],
  ["LP συνολικά στα sessions", d => sg(d.sessLp), d => d.sessLp, 1],
  ["LP ανά session", d => sg(d.sessAvg, 1), d => d.sessAvg, 1],
  ["Δεδομένα"],
  ["Τελευταία ενημέρωση", d => ago(d.updated), null, 0],
];

function renderCompare() {
  const all = realAccounts();
  CMP.ids = CMP.ids.filter(id => DB.accounts[id]);
  if (!CMP.ids.length) CMP.ids = all.slice(0, 4).map(a => a.id);
  $("cmpPick").innerHTML = all.length ? all.map(a => `<label class="chip${CMP.ids.includes(a.id) ? " on" : ""}"><input type="checkbox" value="${esc(a.id)}"${CMP.ids.includes(a.id) ? " checked" : ""}> ${esc(a.label)} <small>${GROUPS[a.group || "me"]}</small></label>`).join("")
    : `<p class="empty">Πρόσθεσε πρώτα summoners (paste του προφίλ τους).</p>`;
  document.querySelectorAll("[data-cq]").forEach(b => b.classList.toggle("on", b.dataset.cq === CMP.q));
  const accs = CMP.ids.map(id => DB.accounts[id]);
  if (accs.length < 2) { $("cmpOut").innerHTML = `<p class="empty">Διάλεξε τουλάχιστον 2 summoners.</p>`; return; }
  const data = accs.map(a => cmpData(a, CMP.q));
  const wins = accs.map(() => 0);
  const body = CMP_ROWS.map(([name, show, val, better]) => {
    if (!show) return `<tr class="grp"><th colspan="${accs.length + 1}">${name}</th></tr>`;
    const vals = val ? data.map(d => cmpRound(val(d))) : [];
    const valid = vals.filter(v => v != null && Number.isFinite(v));
    const best = better && valid.length > 1 && new Set(valid).size > 1 ? (better > 0 ? Math.max(...valid) : Math.min(...valid)) : null;
    return `<tr><th>${name}</th>${data.map((d, i) => {
      const isBest = best != null && vals[i] === best;
      if (isBest) wins[i]++;
      return `<td class="${isBest ? "best" : ""}">${show(d)}</td>`;
    }).join("")}</tr>`;
  }).join("");
  // Κοινοί champions: όσοι παίζονται από 2+ summoners, με games/WR του καθενός
  const map = new Map();
  data.forEach((d, i) => d._pool.forEach(c => { const k = c.name; if (!map.has(k)) map.set(k, []); map.get(k)[i] = c; }));
  const common = [...map.entries()].filter(([, l]) => l.filter(Boolean).length >= 2)
    .map(([n, l]) => ({ n, l, g: l.reduce((t, c) => t + (c?.games || 0), 0) })).sort((x, y) => y.g - x.g).slice(0, 25);
  const cWr = c => c ? c.wr ?? c.wins / c.games : null;
  const commonHtml = common.length ? `<h3>Κοινοί champions</h3><div class="scroll"><table class="cmp-t">
    <thead><tr><th>Champion</th>${accs.map(a => `<th>${esc(a.label)}</th>`).join("")}</tr></thead>
    <tbody>${common.map(({ n, l }) => {
      const ws = accs.map((_, i) => l[i] && l[i].games >= 5 ? cmpRound(cWr(l[i])) : null), vw = ws.filter(x => x != null), bw = vw.length > 1 && new Set(vw).size > 1 ? Math.max(...vw) : null;
      return `<tr><th>${esc(n)}</th>${accs.map((_, i) => { const c = l[i]; return `<td class="${bw != null && ws[i] === bw ? "best" : ""}">${c ? `${c.games}g · <span style="color:${wrColor(cWr(c))}">${wrPct(cWr(c))}</span>${c.kdaRatio != null ? ` <small>${c.kdaRatio.toFixed(2)}</small>` : ""}` : "<small>-</small>"}</td>`; }).join("")}</tr>`;
    }).join("")}</tbody></table></div><p><small>Τονίζεται το καλύτερο WR όπου υπάρχουν ≥5 games. Δεξιά από το WR είναι το KDA ratio.</small></p>` : "";
  $("cmpOut").innerHTML = `<div class="scroll cmp-wrap"><table class="cmp-t">
    <thead><tr><th></th>${accs.map((a, i) => `<th><button class="link" data-open="${esc(a.id)}">${esc(a.label)}</button><small>${GROUPS[a.group || "me"]} · πρώτος σε ${wins[i]}</small></th>`).join("")}</tr></thead>
    <tbody>${body}</tbody></table></div>
    <p><small>Τονίζεται το καλύτερο ανά γραμμή. Το «πρώτος σε» μετράει σε πόσες γραμμές είναι καλύτερος ο καθένας. Τα stats σεζόν και τα πρόσφατα games έρχονται από τη σελίδα προφίλ. Pool, CS/Gold, mastery και pentakills έρχονται από τη σελίδα Champions (αν έχει γίνει paste). Rank, στόχος, LP/game και sessions έρχονται από το calc κάθε summoner.</small></p>
    ${commonHtml}`;
}

$("cmpPick").addEventListener("change", e => {
  if (e.target.type !== "checkbox") return;
  CMP.ids = [...$("cmpPick").querySelectorAll("input:checked")].map(x => x.value);
  cmpSave(); renderCompare();
});
document.querySelectorAll("[data-cq]").forEach(b => b.addEventListener("click", () => { CMP.q = b.dataset.cq; cmpSave(); renderCompare(); }));
$("cmpOut").addEventListener("click", e => {
  const id = e.target.closest("[data-open]")?.dataset.open;
  if (id) { switchAccount(id); closeDlg($("cmpDlg")); toast(`Άνοιξε: ${DB.accounts[id].label}`); }
});
const openCompare = () => { closeDlg($("sumDlg")); renderCompare(); openDlg($("cmpDlg")); };
$("openCompare").onclick = openCompare;
$("sumCompare").onclick = openCompare;
$("cmpDlg").addEventListener("click", e => { if (e.target === e.currentTarget) closeDlg(e.currentTarget); });
document.addEventListener("keydown", e => {
  if (e.key.toLowerCase() !== "c" || e.ctrlKey || e.metaKey || e.altKey || isField(e.target) || document.querySelector("dialog[open]")) return;
  e.preventDefault(); openCompare();
});

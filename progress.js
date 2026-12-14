// ---- Πρόοδος: κάθε import (paste) κρατά ένα στιγμιότυπο του account ----
// Στιγμιότυπο: { t, r: { solo: [cur, w, l], flex: [...] }, c: { champion: [games, wins] } (Solo/Duo) }
// Δίνει γράφημα rank στον χρόνο, πίνακα με τις αλλαγές και diff από το προηγούμενο paste.

const SNAP_MAX = 300;

function takeSnapshot(a, prev) {
  const r = {};
  for (const q of ["solo", "flex"]) {
    const x = a.profile?.ranked?.[q];
    r[q] = x && x.cur != null ? [x.cur, x.w ?? null, x.l ?? null] : prev?.r?.[q] || null;
  }
  const list = a.champs?.queues?.soloqueue || a.profile?.queues?.soloqueue?.champions || [];
  const c = {};
  // [games, wins, kills, deaths, assists] ανά champion, για να φαίνεται αργότερα και η πορεία του KDA
  list.filter(x => x.games).forEach(x => { c[x.name] = [x.games, x.wins ?? Math.round(x.games * (x.wr || 0)), x.kda?.k ?? null, x.kda?.d ?? null, x.kda?.a ?? null]; });
  return { t: Date.now(), r, c: Object.keys(c).length ? c : prev?.c || {} };
}

// Γράφει στιγμιότυπο για το ενεργό account και επιστρέφει κείμενο με τις αλλαγές από το προηγούμενο
function recordSnapshot() {
  const a = acc();
  if (a.id === "manual") return "";
  a.history = a.history || [];
  const prev = a.history[a.history.length - 1] || null, snap = takeSnapshot(a, prev);
  const same = prev && JSON.stringify(prev.r) === JSON.stringify(snap.r) && JSON.stringify(prev.c) === JSON.stringify(snap.c);
  if (same) { prev.t = snap.t; saveAccounts(); return "Καμία αλλαγή από το προηγούμενο paste."; }
  a.history.push(snap);
  if (a.history.length > SNAP_MAX) a.history.splice(0, a.history.length - SNAP_MAX);
  saveAccounts();
  return prev ? snapDiff(prev, snap) : "";
}

function snapDiff(p, s) {
  const out = [];
  for (const [q, n] of [["solo", "Solo/Duo"], ["flex", "Flex"]]) {
    const a = p.r?.[q], b = s.r?.[q];
    if (!a || !b) continue;
    const dw = (b[1] ?? 0) - (a[1] ?? 0), dl = (b[2] ?? 0) - (a[2] ?? 0), dlp = b[0] - a[0];
    if (dw || dl || dlp) out.push(`${n}: ${dw || dl ? `${dw}W ${dl}L, ` : ""}${dlp >= 0 ? "+" : "−"}${Math.abs(dlp)} LP → ${label(b[0])}`);
  }
  // Μόνο champions που υπήρχαν και στο προηγούμενο (αλλιώς το πρώτο paste της σελίδας Champions θα έβγαζε ψεύτικα «νέα» games)
  const ch = Object.entries(s.c || {}).filter(([k]) => p.c?.[k]).map(([k, v]) => { const o = p.c[k]; return [k, v[1] - o[1], v[0] - v[1] - (o[0] - o[1])]; })
    .filter(([, w, l]) => w > 0 || l > 0).sort((x, y) => y[1] + y[2] - x[1] - x[2]).slice(0, 3);
  if (ch.length) out.push(ch.map(([k, w, l]) => `${k} ${w}-${l}`).join(", "));
  return out.length ? `Από ${ago(p.t)}: ` + out.join(" · ") : "";
}

function renderProgress() {
  const box = $("progress");
  if (!box) return;
  const h = (acc().history || []).filter(x => x.r?.[S.q]);
  if (h.length < 1) { box.innerHTML = `<p class="empty">Κάθε paste του προφίλ κρατά ένα στιγμιότυπο (rank, W/L, champions). Με δύο ή περισσότερα paste σε διαφορετικές μέρες βλέπεις εδώ την πορεία σου.</p>`; return; }
  const pts = h.map(x => ({ t: x.t, v: x.r[S.q][0], w: x.r[S.q][1], l: x.r[S.q][2] }));
  if (S.cur != null && (!pts.length || pts[pts.length - 1].v !== S.cur)) pts.push({ t: Date.now(), v: S.cur, now: true });
  const W = Math.max(320, box.clientWidth || 800), H = 190, P = { l: 92, r: 14, t: 12, b: 22 };
  const vs = pts.map(p => p.v).concat(S.tgt > 0 ? [S.tgt] : []);
  let lo = Math.floor((Math.min(...vs) - 30) / 100) * 100, hi = Math.ceil((Math.max(...vs) + 30) / 100) * 100;
  if (hi - lo < 200) hi = lo + 200;
  const t0 = pts[0].t, t1 = Math.max(pts[pts.length - 1].t, t0 + 1);
  const X = t => pts.length === 1 ? (P.l + W - P.r) / 2 : P.l + (t - t0) / (t1 - t0) * (W - P.l - P.r);
  const Y = v => P.t + (hi - v) / (hi - lo) * (H - P.t - P.b);
  const step = hi - lo > 1200 ? 400 : 100;
  let grid = "";
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" class="${v % 400 ? "" : "major"}"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end">${label(v).replace(/ 0 LP$/, "")}</text>`;
  const tgt = S.tgt > S.cur && S.tgt <= hi ? `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(S.tgt)}" y2="${Y(S.tgt)}" class="tgt"/><text x="${W - P.r}" y="${Y(S.tgt) - 4}" text-anchor="end" class="tgt">στόχος</text>` : "";
  const line = pts.map(p => `${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join(" ");
  const dots = pts.map(p => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3"><title>${new Date(p.t).toLocaleDateString("el-GR")}: ${label(p.v)}${p.now ? " (τώρα)" : ""}</title></circle>`).join("");
  const d0 = new Date(t0).toLocaleDateString("el-GR"), d1 = new Date(t1).toLocaleDateString("el-GR");
  const first = pts[0], last = pts[pts.length - 1], dlp = last.v - first.v;
  const rows = h.slice().reverse().slice(0, 12).map((x, i, arr) => {
    const o = arr[i + 1]?.r?.[S.q], c = x.r[S.q];
    const dl = o ? c[0] - o[0] : null, dw = o && c[1] != null && o[1] != null ? c[1] - o[1] : null, dll = o && c[2] != null && o[2] != null ? c[2] - o[2] : null;
    return `<tr><td>${new Date(x.t).toLocaleString("el-GR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td><td>${label(c[0])}</td>
      <td class="${dl > 0 ? "pos" : dl < 0 ? "neg" : ""}">${dl == null ? "-" : (dl > 0 ? "+" : dl < 0 ? "−" : "") + Math.abs(dl)}</td>
      <td>${dw == null || (!dw && !dll) ? "-" : `<span class="pos">+${dw}</span> / <span class="neg">+${dll}</span>`}</td><td>${c[1] != null ? `${c[1]}W / ${c[2]}L` : "-"}</td></tr>`;
  }).join("");
  box.innerHTML = `
    <div class="an-top">
      <div><span class="lbl">Από ${d0}</span><b class="${dlp > 0 ? "pos" : dlp < 0 ? "neg" : ""}">${dlp > 0 ? "+" : dlp < 0 ? "−" : ""}${Math.abs(dlp)} LP</b></div>
      <div><span class="lbl">Αρχή → τώρα</span><b>${label(first.v)} → ${label(last.v)}</b></div>
      <div><span class="lbl">Στιγμιότυπα</span><b>${h.length}</b></div>
      ${first.w != null && pts.filter(p => p.w != null).length > 1 ? (() => { const lw = pts.filter(p => p.w != null).pop(); const gw = lw.w - first.w, gl = lw.l - first.l; return gw + gl <= 0 ? "" : `<div><span class="lbl">Games στο διάστημα</span><b>${gw}W ${gl}L${gw + gl ? ` <small>${wrPct(gw / (gw + gl))}</small>` : ""}</b></div>`; })() : ""}
    </div>
    <svg class="prog-chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Rank στον χρόνο">${grid}${tgt}<polyline points="${line}"/>${dots}
      <text x="${P.l}" y="${H - 4}">${d0}</text><text x="${W - P.r}" y="${H - 4}" text-anchor="end">${d1}</text></svg>
    <table class="num"><thead><tr><th>Paste</th><th>Rank</th><th>Δ LP</th><th>Δ W / L</th><th>Σεζόν</th></tr></thead><tbody>${rows}</tbody></table>
    ${champTrend(acc().history || [])}`;
}

// Πορεία champions (Solo/Duo) από το πρώτο στιγμιότυπο που υπήρχαν ως το τελευταίο:
// games και W-L στο διάστημα, WR στο διάστημα και K/D/A τότε → τώρα (όπου το κρατάνε τα στιγμιότυπα)
function champTrend(hist) {
  const snaps = hist.filter(x => x.c && Object.keys(x.c).length);
  if (snaps.length < 2) return "";
  const last = snaps[snaps.length - 1].c, rows = [];
  for (const [name, now] of Object.entries(last)) {
    const first = snaps.find(x => x.c[name])?.c[name];
    if (!first || first === now) continue;
    const dg = now[0] - first[0], dw = now[1] - first[1];
    if (dg <= 0) continue;
    const kda = v => v && v[2] != null ? `${v[2]}/${v[3]}/${v[4]}` : null;
    const ratio = v => v && v[2] != null ? (v[2] + v[4]) / Math.max(1, v[3]) : null;
    rows.push({ name, dg, dw, dl: dg - dw, wr: dw / dg, k0: kda(first), k1: kda(now), r0: ratio(first), r1: ratio(now), wr0: first[1] / first[0], wr1: now[1] / now[0] });
  }
  if (!rows.length) return "";
  rows.sort((a, b) => b.dg - a.dg);
  return `<h3>Champions από την αρχή (Solo/Duo)</h3>
    <table class="num"><thead><tr><th>Champion</th><th>Games</th><th>W - L</th><th>WR στο διάστημα</th><th>WR σεζόν τότε → τώρα</th><th>K/D/A τότε → τώρα</th></tr></thead><tbody>
    ${rows.slice(0, 10).map(r => `<tr><td>${esc(r.name)}</td><td>+${r.dg}</td><td><span class="pos">${r.dw}</span> - <span class="neg">${r.dl}</span></td>
      <td style="color:${wrColor(r.wr)}">${wrPct(r.wr)}</td>
      <td>${wrPct(r.wr0)} → <span class="${r.wr1 > r.wr0 ? "pos" : r.wr1 < r.wr0 ? "neg" : ""}">${wrPct(r.wr1)}</span></td>
      <td>${r.k0 && r.k1 ? `${r.k0} → <span class="${r.r1 > r.r0 ? "pos" : r.r1 < r.r0 ? "neg" : ""}">${r.k1}</span>` : "-"}</td></tr>`).join("")}
    </tbody></table>`;
}
window.addEventListener("resize", () => { clearTimeout(window.__progT); window.__progT = setTimeout(renderProgress, 200); });
renderProgress();

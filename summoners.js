// ---- Summoners: όλα τα accounts σε έναν πίνακα (σύγκριση + διαχείριση) ----
// Δεδομένα ανά account: profile (σελίδα προφίλ), champs (σελίδα champions) και το calc state του (στόχος, LP ανά game).

let sumQ = "solo", sumSort = "rank", sumDir = -1;

function calcStateOf(id) {
  try { return JSON.parse(localStorage.getItem(calcKeyOf(id))) || null; } catch { return null; }
}
// Στοιχεία ενός account για ένα queue: προτιμά το calc state (στόχος, LP/game), αλλιώς το import
function summaryOf(a, q) {
  const st = id => (a.id === DB.active ? (stash(), S) : calcStateOf(id));
  const s = st(a.id), qs = s ? (s.queues?.[q] || (s.q === q ? s : null)) : null;
  const rk = a.profile?.ranked?.[q] || {}, lpImp = a.profile?.lp?.[q] || {};
  const cur = qs?.cur ?? rk.cur ?? null;
  const w = qs?.rw || rk.w || 0, l = qs?.rl || rk.l || 0;
  const gain = qs?.gain ?? lpImp.gain ?? null, loss = qs?.loss ?? lpImp.loss ?? null;
  const tgt = qs?.tgt && cur != null && qs.tgt > cur ? qs.tgt : null;
  let need = null;
  if (tgt != null && gain && loss) {
    const p = w + l ? w / (w + l) : 0.5, net = p * gain - (1 - p) * loss;
    need = net > 0 ? { games: Math.ceil((tgt - cur) / net), wins: Math.round(Math.ceil((tgt - cur) / net) * p) } : { inf: true };
  }
  const champs = a.champs?.queues?.[QMAP[q]] || a.profile?.queues?.[QMAP[q]]?.champions || [];
  const top = champs.slice().sort((x, y) => y.games - x.games)[0] || null;
  const qd = a.profile?.queues?.[QMAP[q]];
  return { cur, w, l, wr: w + l ? w / (w + l) : null, gain, loss, tgt, need, top, kda: qd?.kda || null, csMin: a.profile?.csMin ?? null,
    stamp: Math.max(a.profile?.stamp || 0, a.champs?.stamp || 0) || null, session: qs ? (qs.net || 0) : 0 };
}
const ago = t => {
  if (!t) return "-";
  const d = Math.floor((Date.now() - t) / 864e5);
  return d <= 0 ? "σήμερα" : d === 1 ? "χθες" : `πριν ${d} μέρες`;
};

function renderSummoners() {
  const list = realAccounts();
  const rows = list.map(a => ({ a, s: summaryOf(a, sumQ) }));
  const key = { name: r => r.a.label.toLowerCase(), group: r => Object.keys(GROUPS).indexOf(r.a.group || "me"), rank: r => r.s.cur ?? -1, wr: r => r.s.wr ?? -1, games: r => r.s.w + r.s.l, need: r => -(r.s.need?.wins ?? 1e9), stamp: r => r.s.stamp ?? 0 }[sumSort];
  rows.sort((x, y) => { const p = key(x), q = key(y); return (p > q ? 1 : p < q ? -1 : 0) * sumDir; });
  const th = (k, t) => `<th data-ss="${k}">${t}${sumSort === k ? (sumDir < 0 ? " ▾" : " ▴") : ""}</th>`;
  const best = Math.max(-1, ...rows.map(r => r.s.cur ?? -1));
  $("sumList").innerHTML = list.length ? `
    <div class="scroll tall"><table class="sum-t">
      <thead><tr>${th("name", "Summoner")}${th("group", "Ομάδα")}${th("rank", "Rank")}${th("games", "W / L")}${th("wr", "WR")}<th>LP/game</th>${th("need", "Για στόχο")}<th>Top champion</th><th>KDA · CS/m</th>${th("stamp", "Ενημέρωση")}<th></th></tr></thead>
      <tbody>${rows.map(({ a, s }) => `<tr class="${a.id === DB.active ? "on" : ""}" data-id="${esc(a.id)}">
        <td><button class="link" data-act="open">${esc(a.label)}</button>${a.id === DB.active ? ' <small>(ανοιχτό)</small>' : ""}</td>
        <td><select data-act="group">${Object.entries(GROUPS).map(([g, n]) => `<option value="${g}"${(a.group || "me") === g ? " selected" : ""}>${n}</option>`).join("")}</select></td>
        <td class="${s.cur != null && s.cur === best && rows.length > 1 ? "hi" : ""}">${s.cur == null ? "-" : label(s.cur)}</td>
        <td>${s.w + s.l ? `<span class="pos">${s.w}</span> / <span class="neg">${s.l}</span>` : "-"}</td>
        <td style="${s.wr == null ? "" : `color:${wrColor(s.wr)}`}">${s.wr == null ? "-" : wrPct(s.wr)}</td>
        <td>${s.gain ? `<span class="pos">+${s.gain}</span> / <span class="neg">−${s.loss}</span>` : "-"}</td>
        <td class="goal wrap">${s.tgt == null ? "<small>-</small>" : s.need?.inf ? `∞ <small>→ ${label(s.tgt)}</small>` : s.need ? `${s.need.wins}W <small>(${s.need.games}g) → ${label(s.tgt)}</small>` : "-"}</td>
        <td class="wrap">${s.top ? `${esc(s.top.name)} <small>${s.top.games}g · ${wrPct(s.top.wr ?? (s.top.wins / Math.max(1, s.top.games)))}</small>` : "-"}</td>
        <td>${s.kda ? `${s.kda.k} / ${s.kda.d} / ${s.kda.a}` : "-"}${s.csMin != null ? ` <small>· ${s.csMin.toFixed(1)}</small>` : ""}</td>
        <td class="wrap"><small>${ago(s.stamp)}${a.profile ? "" : " · χωρίς προφίλ"}${a.champs ? " · champs ✓" : ""}</small></td>
        <td class="acts"><button class="btn" data-act="refresh" title="Paste νέου source για αυτόν">Ανανέωση</button><button class="btn icon danger" data-act="del" aria-label="Διαγραφή">✕</button></td>
      </tr>`).join("")}</tbody></table></div>`
    : `<p class="empty">Δεν υπάρχουν ακόμα summoners. Πάτα «Προσθήκη summoner» και κάνε paste το source της σελίδας προφίλ του (leagueofgraphs, Ctrl+U).</p>`;
  $("sumList").querySelectorAll("th[data-ss]").forEach(t => t.onclick = () => {
    const k = t.dataset.ss;
    sumDir = sumSort === k ? -sumDir : k === "name" || k === "group" ? 1 : -1;
    sumSort = k;
    renderSummoners();
  });
  const kb = storageUsedKB(), last = +localStorage.getItem("lolLastBackup") || 0;
  $("sumStore").innerHTML = `${list.length} summoners · ${kb} KB από ~5 MB · τελευταίο backup: ${last ? ago(last) : "ποτέ"}`;
  getBackupHandle().then(h => { if (h) $("sumStore").innerHTML += ` · αυτόματο backup: <b>${esc(h.name)}</b>`; });
  navigator.storage?.persisted?.().then(p => { $("sumPersist").textContent = p ? "Μόνιμη αποθήκευση: ναι" : "Μόνιμη αποθήκευση: όχι (ο browser μπορεί να τα σβήσει αν θέλει χώρο)"; $("sumPersistBtn").hidden = p; });
}

$("sumList").addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b || b.tagName === "SELECT") return;
  const id = b.closest("tr").dataset.id, act = b.dataset.act;
  if (act === "open") { switchAccount(id); closeDlg($("sumDlg")); toast(`Άνοιξε: ${DB.accounts[id].label}`); }
  if (act === "del" && deleteAccount(id)) renderSummoners();
  if (act === "refresh") {
    switchAccount(id);
    closeDlg($("sumDlg"));
    openDlg($("importDlg"));
    $("importStatus").innerHTML = `<small>Ανανέωση για <b>${esc(DB.accounts[id].label)}</b>: άνοιξε το προφίλ του (ή τη σελίδα Champions) στο leagueofgraphs, Ctrl+U → Ctrl+A → Ctrl+C και επικόλλησε εδώ.</small>`;
    $("pasteHtml").focus();
  }
});
$("sumList").addEventListener("change", e => {
  if (e.target.dataset.act !== "group") return;
  const id = e.target.closest("tr").dataset.id;
  DB.accounts[id].group = e.target.value;
  saveAccounts();
  fillAccountSelect($("acctSel"), onAccountSwitch);
});
document.querySelectorAll("[data-sq]").forEach(b => b.addEventListener("click", () => {
  sumQ = b.dataset.sq;
  document.querySelectorAll("[data-sq]").forEach(x => x.classList.toggle("on", x === b));
  renderSummoners();
}));
$("openSummoners").onclick = () => { renderSummoners(); openDlg($("sumDlg")); };
$("sumAdd").onclick = () => {
  closeDlg($("sumDlg"));
  openDlg($("importDlg"));
  $("importStatus").innerHTML = "<small>Νέος summoner: άνοιξε το προφίλ του στο leagueofgraphs, Ctrl+U → Ctrl+A → Ctrl+C και επικόλλησε εδώ. Δημιουργείται μόνο του (όνομα#tag + region) με δικά του stats, στόχο και ιστορικό.</small>";
  $("pasteHtml").focus();
};
$("sumBackup").onclick = () => { exportBackup(); renderSummoners(); };
$("sumAuto").onclick = () => chooseBackupFile().then(renderSummoners);
$("sumRestore").addEventListener("change", e => importBackupFile(e.target.files[0]));
$("sumPersistBtn").onclick = async () => {
  const ok = await navigator.storage?.persist?.();
  toast(ok ? "Τα δεδομένα δεν θα σβηστούν αυτόματα από τον browser." : "Ο browser δεν το επέτρεψε. Κράτα backup για σιγουριά.", !ok);
  renderSummoners();
};
$("sumDlg").addEventListener("click", e => { if (e.target === e.currentTarget) closeDlg(e.currentTarget); });
// Ζητάμε μόνιμη αποθήκευση μία φορά, αφού υπάρχουν δεδομένα που αξίζει να μη χαθούν
if (realAccounts().length) navigator.storage?.persisted?.().then(p => { if (!p) navigator.storage.persist?.(); });

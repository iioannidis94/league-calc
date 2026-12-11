const MMR_PER_WIN = 25;
const KEY = "lolSummonerState";
const $ = id => document.getElementById(id);

const S = { url: "", queue: "solo", cur: 0, tgt: 0, w: 0, l: 0, gain: 20, loss: 18 };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}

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
  localStorage.setItem(KEY, JSON.stringify(S));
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

// ---- leagueofgraphs ----
const PROXIES = [
  u => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u),
  u => "https://corsproxy.io/?url=" + encodeURIComponent(u),
  u => "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(u),
  u => "https://corsproxy.org/?" + encodeURIComponent(u),
  u => "https://thingproxy.freeboard.io/fetch/" + u,
  u => "https://api.allorigins.win/get?url=" + encodeURIComponent(u),
];

async function fetchHtml(url) {
  let err;
  for (const p of PROXIES) {
    try {
      const r = await fetch(p(url), { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      let t = await r.text();
      if (t.startsWith('{"contents"')) t = JSON.parse(t).contents || "";
      if (t.length > 2000 && t.includes("lolg-pr__")) return t;
    } catch (e) { err = e; }
  }
  throw err || new Error("empty response");
}

// Κάθε queue είναι ένα .lolg-pr__figures με tier, LP, όνομα queue και "Wins: X — Losses: Y"
function parseSummoner(html, queue) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const want = queue === "solo" ? /soloqueue|solo/i : /flex/i;
  const box = [...doc.querySelectorAll(".lolg-pr__figures")]
    .find(f => want.test(f.querySelector(".lolg-pr__queue")?.textContent || ""));
  const out = {};
  if (!box) return out;
  const num = s => +s.replace(/[,.]/g, "");
  const tier = box.querySelector(".lolg-pr__tier")?.textContent.trim().match(/^(\w+)\s*(IV|III|II|I)?$/i);
  if (tier) {
    const t = TIERS.findIndex(n => n.toLowerCase() === tier[1].toLowerCase());
    if (t >= 0) {
      const lp = box.querySelector(".lolg-pr__lp")?.textContent.match(/(\d[\d,]*)/);
      out.cur = toTotal(t, tier[2] ? DIVS.indexOf(tier[2].toUpperCase()) : 0, lp ? num(lp[1]) : 0);
    }
  }
  const wl = box.textContent.match(/Wins:\s*(\d[\d,]*)\s*\S*\s*Losses:\s*(\d[\d,]*)/i);
  if (wl) { out.w = num(wl[1]); out.l = num(wl[2]); }
  return out;
}

function apply(found, st, url) {
  if (found.cur == null && found.w == null) throw new Error("δεν βρέθηκαν στοιχεία (unranked σε αυτό το queue ή άλλαξε η σελίδα)");
  Object.assign(S, found, { url, queue: $("queue").value });
  if (S.tgt <= S.cur) S.tgt = Math.min(S.cur + 400, 9 * 400);
  render();
  const got = [found.cur != null && "rank/LP", found.w != null && "W/L"].filter(Boolean).join(" + ");
  st.innerHTML = `<small style='color:var(--win)'>Βρέθηκαν: ${got}. Έλεγξε/διόρθωσε τα πεδία αν χρειάζεται.</small>`;
}

// Εναλλακτικά: επικόλληση του source της σελίδας (Ctrl+U -> αντιγραφή όλων)
$("parseHtml").onclick = () => {
  const st = $("status");
  try { apply(parseSummoner($("html").value, $("queue").value), st, $("url").value.trim()); }
  catch (e) { st.innerHTML = `<small style='color:var(--loss)'>Αποτυχία (${e.message}).</small>`; }
};

// Bookmarklet: τρέχει μέσα στη σελίδα του leagueofgraphs (χωρίς proxy) και στέλνει τα στοιχεία στο hash αυτής της σελίδας
function bookmarklet() {
  const code = `(()=>{const o={};document.querySelectorAll('.lolg-pr__figures').forEach(f=>{const q=(f.querySelector('.lolg-pr__queue')||{}).textContent||'';const k=/flex/i.test(q)?'flex':/solo/i.test(q)?'solo':null;if(!k)return;const m=f.textContent.match(/Wins:\\s*([\\d,]+)\\D*?Losses:\\s*([\\d,]+)/i);o[k]={t:((f.querySelector('.lolg-pr__tier')||{}).textContent||'').trim(),lp:parseInt(((f.querySelector('.lolg-pr__lp')||{}).textContent||'').replace(/\\D/g,''))||0,w:m?+m[1].replace(/,/g,''):null,l:m?+m[2].replace(/,/g,''):null,u:location.href}});location.href=${JSON.stringify(location.href.split("#")[0])}+'#'+encodeURIComponent(JSON.stringify(o))})()`;
  return "javascript:" + encodeURIComponent(code);
}
$("bm").href = bookmarklet();

function importHash() {
  if (location.hash.length < 2) return;
  let o;
  try { o = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch { $("status").innerHTML = "<small style='color:var(--loss)'>Μη έγκυρα δεδομένα από το bookmarklet.</small>"; return; }
  history.replaceState(null, "", location.pathname + location.search);
  const q = o[$("queue").value] ? $("queue").value : Object.keys(o)[0];
  const r = o[q], st = $("status");
  if (!r) { st.innerHTML = "<small style='color:var(--loss)'>Το bookmarklet δεν βρήκε ranked στοιχεία στη σελίδα.</small>"; return; }
  const found = {};
  const m = r.t.match(/^(\w+)\s*(IV|III|II|I)?$/i), t = m ? TIERS.findIndex(n => n.toLowerCase() === m[1].toLowerCase()) : -1;
  if (t >= 0) found.cur = toTotal(t, m[2] ? DIVS.indexOf(m[2].toUpperCase()) : 0, r.lp);
  if (r.w != null) { found.w = r.w; found.l = r.l; }
  try { $("queue").value = q; apply(found, st, r.u || S.url); } catch (e) { st.innerHTML = `<small style='color:var(--loss)'>${e.message}</small>`; }
}

async function load() {
  const url = $("url").value.trim();
  const st = $("status");
  if (!/^https?:\/\/(www\.)?leagueofgraphs\.com\/(\w+\/)?summoner\//i.test(url)) {
    st.innerHTML = "<small style='color:var(--loss)'>Βάλε link της μορφής https://www.leagueofgraphs.com/summoner/eune/Name-TAG</small>";
    return;
  }
  st.innerHTML = "<small>Φόρτωση…</small>";
  try {
    apply(parseSummoner(await fetchHtml(url), $("queue").value), st, url);
  } catch (e) {
    st.innerHTML = `<small style='color:var(--loss)'>Αποτυχία ανάγνωσης (${e.message}). Άνοιξε τη σελίδα, πάτα Ctrl+U, αντίγραψε όλο το source και επικόλλησέ το στο πλαίσιο «Επικόλληση source», ή συμπλήρωσε χειροκίνητα.</small>`;
  }
}
$("load").onclick = load;

render();
importHash();
addEventListener("hashchange", importHash);

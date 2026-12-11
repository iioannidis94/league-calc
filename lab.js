// ---- Test lab: fetch του προφίλ από leagueofgraphs / mobalytics με όνομα#tag ή link ----
// Πειραματικό. Δεν αγγίζει το κεντρικό site εκτός αν πατήσεις «Εφαρμογή».
// Ο browser μπλοκάρει (CORS) τα απευθείας requests σε άλλα sites, οπότε δοκιμάζουμε και μέσω proxy.

const LAB_KEY = "lolLab";
const LAB = Object.assign({ q: "", region: "eune", proxy: "direct", custom: "" }, (() => { try { return JSON.parse(localStorage.getItem(LAB_KEY)) || {}; } catch { return {}; } })());
const labSave = () => localStorage.setItem(LAB_KEY, JSON.stringify(LAB));

const LAB_PROXIES = {
  direct: { name: "Απευθείας (χωρίς proxy)", wrap: u => u },
  allorigins: { name: "allorigins.win (δημόσιο)", wrap: u => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u) },
  corsproxy: { name: "corsproxy.io (δημόσιο)", wrap: u => "https://corsproxy.io/?url=" + encodeURIComponent(u) },
  custom: { name: "Δικός μου proxy (Worker / Function)", wrap: u => LAB.custom.replace(/\/?$/, "") + "/?url=" + encodeURIComponent(u) },
};

// "Name#TAG", "Name-TAG" ή link leagueofgraphs / mobalytics → { name, tag, region }
function labParseInput(s, region) {
  s = s.trim();
  let m = s.match(/leagueofgraphs\.com\/(?:[a-z]{2}\/)?summoner\/(?:[a-z-]+\/)?([a-z0-9]+)\/([^/?#]+)/i);
  if (m) { const [n, t] = decodeURIComponent(m[2]).split(/-(?=[^-]+$)/); return { name: n, tag: t || "", region: m[1].toLowerCase() }; }
  m = s.match(/mobalytics\.gg\/lol\/profile\/([a-z0-9]+)\/([^/?#]+)/i);
  if (m) { const [n, t] = decodeURIComponent(m[2]).split(/-(?=[^-]+$)/); return { name: n, tag: t || "", region: m[1].toLowerCase() }; }
  m = s.match(/^(.+?)\s*[#-]\s*([^#\s-]+)$/);
  if (m) return { name: m[1].trim(), tag: m[2].trim(), region };
  return null;
}
const labUrls = ({ name, tag, region }) => ({
  log: `https://www.leagueofgraphs.com/summoner/${region}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`,
  moba: `https://mobalytics.gg/lol/profile/${region}/${encodeURIComponent(name.toLowerCase())}-${encodeURIComponent(tag.toLowerCase())}/overview`,
});

async function labFetch(url, proxyKey) {
  const t0 = performance.now();
  const target = LAB_PROXIES[proxyKey].wrap(url);
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(target, { signal: ctl.signal });
    const html = await r.text();
    return { ok: r.ok, status: r.status, html, ms: Math.round(performance.now() - t0), via: target };
  } catch (e) {
    const why = e.name === "AbortError" ? "timeout (20s)" : "μπλοκαρίστηκε από τον browser (CORS) ή δεν απάντησε ο server";
    return { ok: false, status: 0, html: "", err: `${e.name}: ${why}`, ms: Math.round(performance.now() - t0), via: target };
  } finally { clearTimeout(to); }
}

// Σελίδα Cloudflare / bot check αντί για το πραγματικό προφίλ
// (κανονικές σελίδες έχουν κι αυτές script του Cloudflare, οπότε κοιτάμε τον τίτλο και το μέγεθος)
const labBlocked = html => /<title>\s*(Just a moment|Attention Required|Access denied)/i.test(html) || (/cf-chl|cf-browser-verification/i.test(html) && html.length < 60000);

// JSON που είναι ενσωματωμένο στη σελίδα (Next.js, Apollo, application/json scripts)
function labJsonBlobs(html) {
  const doc = new DOMParser().parseFromString(html, "text/html"), out = [];
  doc.querySelectorAll('script[type="application/json"], script#__NEXT_DATA__, script[type="application/ld+json"]').forEach(s => {
    try { out.push({ name: s.id || s.type, data: JSON.parse(s.textContent) }); } catch {}
  });
  doc.querySelectorAll("script:not([src])").forEach(s => {
    const m = s.textContent.match(/window\.(__[A-Z_]+__)\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
    if (m) try { out.push({ name: "window." + m[1], data: JSON.parse(m[2]) }); } catch {}
  });
  return out;
}
// Πόσες φορές εμφανίζονται χρήσιμα κλειδιά (για να δούμε τι data υπάρχει)
const LAB_KEYS = ["kills", "deaths", "assists", "kda", "cs", "gold", "damage", "vision", "lp", "tier", "rank", "wins", "losses", "winrate", "champion", "matchId", "gameDuration", "role", "items", "runes", "timeline"];
function labKeyStats(data) {
  const cnt = {}, seen = new Set();
  const walk = (v, d) => {
    if (!v || typeof v !== "object" || d > 40 || seen.has(v)) return;
    seen.add(v);
    for (const [k, x] of Object.entries(v)) {
      const kl = k.toLowerCase();
      LAB_KEYS.forEach(w => { if (kl === w.toLowerCase() || kl.includes(w.toLowerCase())) cnt[w] = (cnt[w] || 0) + 1; });
      walk(x, d + 1);
    }
  };
  walk(data, 0);
  return cnt;
}
function labTree(v, depth = 0) {
  if (v === null || typeof v !== "object") return `<span class="lab-v">${esc(JSON.stringify(v)).slice(0, 80)}</span>`;
  if (depth >= 3) return `<span class="lab-v">${Array.isArray(v) ? `[${v.length}]` : `{${Object.keys(v).length}}`}</span>`;
  const ents = Array.isArray(v) ? v.slice(0, 3).map((x, i) => [i, x]) : Object.entries(v).slice(0, 40);
  return `<ul>${ents.map(([k, x]) => `<li><b>${esc(k)}</b>: ${labTree(x, depth + 1)}</li>`).join("")}${Array.isArray(v) && v.length > 3 ? `<li>… ${v.length} συνολικά</li>` : ""}</ul>`;
}
function labDownload(html, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const labHtml = {}; // τελευταίο HTML ανά πηγή, για download / εφαρμογή
function labHead(src, url, r) {
  const kb = r.html ? ` · ${Math.round(r.html.length / 1024)} KB` : "";
  const blocked = r.html && labBlocked(r.html);
  const cls = r.ok && !blocked ? "pos" : "neg";
  const st = r.err || (blocked ? `HTTP ${r.status}: σελίδα Cloudflare / bot check, όχι το προφίλ` : `HTTP ${r.status}`);
  return `<div class="lab-head"><b>${src}</b> <span class="${cls}">${r.ok && !blocked ? "OK" : "Απέτυχε"}</span> <small>${esc(st)} · ${r.ms} ms${kb}</small></div>
    <small class="lab-url">${esc(url)}</small>`;
}

function labLog(r, url) {
  let body = "";
  if (r.ok && !labBlocked(r.html)) {
    try {
      const p = parseProfile(r.html);
      if (!p.name) throw new Error("δεν βρέθηκε προφίλ (λάθος όνομα/region ή άλλαξε η σελίδα)");
      const rk = x => x?.cur != null ? `${label(x.cur)} (${x.w}W/${x.l}L)` : "-";
      const lp = x => x ? `+${x.gain ?? "-"} / −${x.loss ?? "-"}` : "-";
      body = `<ul class="lab-list">
        <li>Summoner: <b>${esc(p.name)}#${esc(p.tag)}</b> (${esc(p.region || "")})</li>
        <li>Solo/Duo: ${rk(p.ranked.solo)} · LP/game ${lp(p.lp?.solo)}</li>
        <li>Flex: ${rk(p.ranked.flex)} · LP/game ${lp(p.lp?.flex)}</li>
        <li>Queues: ${Object.keys(p.queues).join(", ") || "-"} · champions (solo): ${p.queues.soloqueue?.champions.length ?? 0}</li>
        <li>Τελευταία games: ${p.matches.length} (με LP: ${p.matches.filter(m => m.lp).length})</li></ul>
        <div class="row"><button class="win" data-lab="apply">Εφαρμογή στο κεντρικό site</button><button class="btn" data-lab="dl-log">Κατέβασμα HTML</button></div>`;
    } catch (e) { body = `<p class="neg">Ήρθε HTML αλλά ο parser απέτυχε: ${esc(e.message)}</p><div class="row"><button class="btn" data-lab="dl-log">Κατέβασμα HTML</button></div>`; }
  } else if (r.html) body = `<div class="row"><button class="btn" data-lab="dl-log">Κατέβασμα απάντησης</button></div>`;
  return labHead("leagueofgraphs", url, r) + body;
}

function labMoba(r, url) {
  let body = "";
  if (r.ok && !labBlocked(r.html)) {
    const blobs = labJsonBlobs(r.html);
    body = blobs.length ? blobs.map(b => {
      const st = labKeyStats(b.data), size = Math.round(JSON.stringify(b.data).length / 1024);
      const keys = Object.entries(st).sort((a, c) => c[1] - a[1]).map(([k, n]) => `${k} ×${n}`).join(" · ") || "κανένα γνωστό κλειδί";
      return `<details class="lab-blob"><summary>${esc(b.name)} <small>${size} KB · ${esc(keys)}</small></summary><div class="lab-tree">${labTree(b.data)}</div></details>`;
    }).join("") : `<p><small>Δεν βρέθηκε ενσωματωμένο JSON. Μάλλον τα data φορτώνουν μετά μέσω API (GraphQL), όχι μέσα στο HTML.</small></p>`;
    body += `<div class="row"><button class="btn" data-lab="dl-moba">Κατέβασμα HTML</button></div>`;
  } else if (r.html) body = `<div class="row"><button class="btn" data-lab="dl-moba">Κατέβασμα απάντησης</button></div>`;
  return labHead("mobalytics", url, r) + body;
}

async function labRun() {
  const out = $("labOut"), who = labParseInput($("labQ").value, $("labRegion").value);
  LAB.q = $("labQ").value; LAB.region = $("labRegion").value; LAB.proxy = $("labProxy").value; LAB.custom = $("labCustom").value.trim(); labSave();
  if (!who) { out.innerHTML = `<p class="neg">Γράψε Όνομα#TAG ή επικόλλησε link από leagueofgraphs / mobalytics.</p>`; return; }
  if (LAB.proxy === "custom" && !/^https:\/\//.test(LAB.custom)) { out.innerHTML = `<p class="neg">Βάλε το https:// URL του δικού σου proxy.</p>`; return; }
  const u = labUrls(who), keys = LAB.proxy === "all" ? Object.keys(LAB_PROXIES).filter(k => k !== "custom" || LAB.custom) : [LAB.proxy];
  out.innerHTML = `<p><small>${esc(who.name)}#${esc(who.tag)} (${esc(who.region)}) · δοκιμή…</small></p>`;
  $("labGo").disabled = true;
  const rows = [];
  for (const k of keys) {
    const [a, b] = await Promise.all([labFetch(u.log, k), labFetch(u.moba, k)]);
    if (a.ok && !labBlocked(a.html)) labHtml.log = a.html; else if (!labHtml.log) labHtml.log = a.html;
    if (b.ok && !labBlocked(b.html)) labHtml.moba = b.html; else if (!labHtml.moba) labHtml.moba = b.html;
    rows.push(`<div class="lab-try"><h3>${esc(LAB_PROXIES[k].name)}</h3><div class="lab-cols"><div>${labLog(a, u.log)}</div><div>${labMoba(b, u.moba)}</div></div></div>`);
    out.innerHTML = rows.join("");
  }
  $("labGo").disabled = false;
}

$("labQ").value = LAB.q; $("labRegion").value = LAB.region; $("labProxy").value = LAB.proxy; $("labCustom").value = LAB.custom;
const labShowCustom = () => ($("labCustomWrap").hidden = !["custom", "all"].includes($("labProxy").value));
labShowCustom();
$("labProxy").addEventListener("change", labShowCustom);
$("labGo").onclick = labRun;
$("labQ").addEventListener("keydown", e => { if (e.key === "Enter") labRun(); });
$("labOut").addEventListener("click", e => {
  const a = e.target.closest("[data-lab]")?.dataset.lab;
  if (a === "dl-log" && labHtml.log) labDownload(labHtml.log, "leagueofgraphs.html");
  if (a === "dl-moba" && labHtml.moba) labDownload(labHtml.moba, "mobalytics.html");
  if (a === "apply" && labHtml.log) { $("pasteHtml").value = labHtml.log; $("parseHtml").click(); }
});

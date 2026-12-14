// Parser για το source (Ctrl+U) του προφίλ leagueofgraphs. Μόνο paste, χωρίς fetch/proxies.
//
// Selectors (όλα μέσα στο source):
//  Όνομα/tag/region : .lolg-summoner-header__name, .lolg-summoner-header__tag, link[rel=canonical] (/summoner/<region>/<name>-<tag>)
//  Rank ανά queue   : .lolg-pr__figures -> .lolg-pr__tier, .lolg-pr__lp, .lolg-pr__queue, "Wins: X — Losses: Y"
//  Ανά queue (pane) : [data-queue="all|soloqueue|flex|arena|aram|ranked|normal-ranked"], κάθε pane έχει
//    KDA/games/WR   : .lolg-bs__tiles[data-qm-pane="kda"] -> .lolg-bs__tile (Average KDA: .lolg-cs__k/.d/.a, Played, Winrate)
//    Champions      : .lolg-cs__champs[data-qm-pane="champs"] -> .lolg-cs__champ:
//                     .lolg-cs__champ-name, .lolg-cs__champ-kda (.k/.d/.a), .lolg-cs__stat--played .lolg-cs__figure (games),
//                     .lolg-cs__stat--win .lolg-cs__figure (win rate %) -> wins = round(games * wr)
//    Ρόλοι          : .lolg-bs__roles-pane[data-qm-pane="roles"] -> a.lolg-bs__role[data-sort-games][data-sort-winrate], .lolg-bs__role-name
//  Πρόσφατα matches : .lolg-mh__row (--win/--loss) -> .lolg-mh__c-champ img[alt], .lolg-mh__result (Victory/Defeat/Remake),
//                     .lolg-mh__c-result .lolg-mh__c-sub (queue), .lolg-mh__c-kda (.lolg-mh__k/.d/.a + "x.xx KDA"),
//                     .lolg-mh__c-cs (CS + "x.x CS / min"), .lolg-mh__c-kp, .lolg-mh__c-duration, .lpChangeDelta

const QUEUES = ["all", "soloqueue", "flex", "arena", "aram", "ranked", "normal-ranked"];

const num = s => {
  const v = parseFloat(String(s ?? "").replace(/,/g, "").replace(/[^\d.\-]/g, ""));
  return Number.isFinite(v) ? v : null;
};
const txt = (el, sel) => el?.querySelector(sel)?.textContent.replace(/\s+/g, " ").trim() || "";
const kda = el => {
  if (!el) return null;
  const [k, d, a] = ["k", "d", "a"].map(c => num(el.querySelector(`.lolg-cs__${c}, .lolg-mh__${c}`)?.textContent));
  return k == null ? null : { k, d, a };
};
const ratio = x => (x ? (x.k + x.a) / Math.max(1, x.d) : 0);

function parseDoc(html, DP) {
  const Impl = DP || (typeof DOMParser !== "undefined" ? DOMParser : null);
  if (!Impl) throw new Error("λείπει DOMParser");
  return new Impl().parseFromString(html, "text/html");
}

function parseIdentity(doc) {
  const name = txt(doc, ".lolg-summoner-header__name");
  const tag = txt(doc, ".lolg-summoner-header__tag").replace(/^#/, "");
  const region = (doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "").match(/\/summoner\/([^/]+)\//)?.[1] || "";
  return { name, tag, region };
}

function parseQueues(doc) {
  const out = {};
  for (const q of QUEUES) {
    const tiles = doc.querySelector(`.lolg-bs__tiles[data-queue="${q}"]`);
    const o = { games: 0, wr: null, kda: null, champions: [], roles: [] };
    if (tiles) {
      for (const t of tiles.querySelectorAll(".lolg-bs__tile")) {
        const label = txt(t, ".lolg-bs__tile-label").toLowerCase();
        const val = t.querySelector(".lolg-bs__tile-value");
        if (label.includes("kda")) o.kda = kda(val);
        else if (label.includes("played")) o.games = num(val.textContent) || 0;
        else if (label.includes("winrate")) o.wr = num(val.textContent) / 100;
      }
    }
    doc.querySelectorAll(`.lolg-cs__champs[data-queue="${q}"] .lolg-cs__champ`).forEach(c => {
      const games = num(txt(c, ".lolg-cs__stat--played .lolg-cs__figure")) || 0;
      const wr = (num(txt(c, ".lolg-cs__stat--win .lolg-cs__figure")) ?? 0) / 100;
      const wins = Math.round(games * wr);
      const k = kda(c.querySelector(".lolg-cs__champ-kda"));
      o.champions.push({ name: txt(c, ".lolg-cs__champ-name"), games, wins, losses: games - wins, wr: games ? wins / games : 0, kda: k, kdaRatio: ratio(k) });
    });
    doc.querySelectorAll(`.lolg-bs__roles-pane[data-queue="${q}"] a.lolg-bs__role`).forEach(r => {
      const games = num(r.dataset.sortGames) || 0, wr = num(r.dataset.sortWinrate) || 0;
      const wins = Math.round(games * wr);
      o.roles.push({ role: txt(r, ".lolg-bs__role-name"), games, wins, losses: games - wins, wr });
    });
    if (tiles || o.champions.length || o.roles.length) out[q] = o;
  }
  return out;
}

// Ώρα κάθε game: <script id="tooltipData"> {"match-<id>": "<span data-timestamp=\"ms\">…"} 
function matchTimes(doc) {
  const out = {};
  try {
    const j = JSON.parse(doc.getElementById("tooltipData")?.textContent || "{}");
    for (const [k, v] of Object.entries(j)) {
      const m = k.match(/^match-(\d+)$/), t = String(v).match(/data-timestamp="?(\d{10,})/);
      if (m && t) out[m[1]] = +t[1];
    }
  } catch {}
  return out;
}
// Matches: id (μοναδικό, για να μη μετράνε διπλά σε επόμενα imports) και ώρα έναρξης (ms) όπου βρεθεί
function parseMatches(doc) {
  const times = matchTimes(doc);
  return [...doc.querySelectorAll(".lolg-mh__row")].map(r => {
    const id = (r.querySelector('[tooltip-var^="match-"]')?.getAttribute("tooltip-var") || r.querySelector('a[href*="/match/"]')?.getAttribute("href") || "").match(/(\d{6,})/)?.[1] || null;
    const result = txt(r, ".lolg-mh__c-line .lolg-mh__result");
    const dur = txt(r, ".lolg-mh__c-meta .lolg-mh__c-duration").match(/(?:(\d+)min)?\s*(?:(\d+)s)?/) || [];
    return {
      champion: r.querySelector(".lolg-mh__c-champ img")?.getAttribute("alt") || "",
      result: /victory/i.test(result) ? "win" : /defeat/i.test(result) ? "loss" : "remake",
      queue: txt(r, ".lolg-mh__c-result .lolg-mh__c-sub"),
      lp: num(txt(r, ".lpChangeDelta")),
      kda: kda(r.querySelector(".lolg-mh__c-kda")),
      kdaRatio: num(txt(r, ".lolg-mh__c-kda .lolg-mh__c-sub")),
      cs: num(txt(r, ".lolg-mh__c-cs .lolg-mh__c-figure")),
      csMin: num(txt(r, ".lolg-mh__c-cs .lolg-mh__c-sub")),
      kp: (num(txt(r, ".lolg-mh__c-kp .lolg-mh__c-figure")) ?? 0) / 100,
      seconds: (+dur[1] || 0) * 60 + (+dur[2] || 0),
      id, ts: id && times[id] ? times[id] : null,
    };
  });
}

// Ranked στοιχεία ενός queue ("solo" | "flex"): { cur, w, l }
function parseRanked(doc, queue) {
  const R = typeof module !== "undefined" ? require("./rank.js") : { TIERS, DIVS, toTotal };
  const want = queue === "solo" ? /soloqueue|solo/i : /flex/i;
  const box = [...doc.querySelectorAll(".lolg-pr__figures")].find(f => want.test(txt(f, ".lolg-pr__queue")));
  const out = {};
  if (!box) return out;
  const tier = txt(box, ".lolg-pr__tier").match(/^(\w+)\s*(IV|III|II|I)?$/i);
  if (tier) {
    const t = R.TIERS.findIndex(n => n.toLowerCase() === tier[1].toLowerCase());
    if (t >= 0) {
      const lp = txt(box, ".lolg-pr__lp").match(/(\d[\d,]*)/);
      out.cur = R.toTotal(t, tier[2] ? R.DIVS.indexOf(tier[2].toUpperCase()) : 0, lp ? num(lp[1]) : 0);
    }
  }
  const wl = box.textContent.match(/Wins:\s*(\d[\d,]*)\s*\S*\s*Losses:\s*(\d[\d,]*)/i);
  if (wl) { out.w = num(wl[1]); out.l = num(wl[2]); }
  return out;
}

// Μέσα LP ανά win/loss ανά queue από τα πρόσφατα matches που δείχνουν LP (.lpChangeDelta).
// Τα matches είναι από το νεότερο στο παλαιότερο· κρατάμε έως n ανά πλευρά.
// Επιστρέφει { solo: { gain, loss, nw, nl }, flex: {...} } (gain/loss λείπουν αν δεν υπάρχουν δεδομένα).
function lpFromMatches(matches, n = 10) {
  const out = {};
  for (const [q, re] of [["solo", /solo/i], ["flex", /flex/i]]) {
    const ms = matches.filter(m => re.test(m.queue || "") && m.lp != null && m.lp !== 0);
    const w = ms.filter(m => m.result === "win" && m.lp > 0).slice(0, n).map(m => m.lp);
    const l = ms.filter(m => m.result === "loss" && m.lp < 0).slice(0, n).map(m => -m.lp);
    const avg = a => Math.max(1, Math.round(a.reduce((s, x) => s + x, 0) / a.length));
    if (!w.length && !l.length) continue;
    out[q] = { nw: w.length, nl: l.length };
    if (w.length) out[q].gain = avg(w);
    if (l.length) out[q].loss = avg(l);
  }
  return out;
}

// «Recently played with» ανά queue (σεζόν): .lolg-pw__panel[data-queue] → .lolg-pw__friend
//   data-sort-played = games μαζί, data-sort-winrate = WR μαζί (0..1), .lolg-pw__rank = rank του φίλου
function parsePlayedWith(doc) {
  const out = {};
  doc.querySelectorAll(".lolg-pw__panel[data-queue]").forEach(p => {
    const l = [...p.querySelectorAll(".lolg-pw__friend")].map(f => ({
      name: txt(f, ".lolg-pw__name") || f.dataset.sortName || "",
      games: num(f.dataset.sortPlayed) || 0,
      wr: num(f.dataset.sortWinrate),
      rank: txt(f, ".lolg-pw__rank span"),
    })).filter(f => f.name && f.games);
    if (l.length) out[p.dataset.queue] = l;
  });
  return out;
}

// Πλήρης ανάλυση προφίλ
function parseProfile(html, DP) {
  const doc = parseDoc(html, DP);
  const queues = parseQueues(doc);
  const matches = parseMatches(doc);
  const played = matches.filter(m => m.result !== "remake" && m.csMin != null && m.seconds > 300);
  const csMin = played.length ? played.reduce((s, m) => s + m.csMin, 0) / played.length : null;
  return { ...parseIdentity(doc), ranked: { solo: parseRanked(doc, "solo"), flex: parseRanked(doc, "flex") }, queues, matches, csMin, lp: lpFromMatches(matches), playedWith: parsePlayedWith(doc) };
}

// ---- Σελίδα «Champions» (/summoner/champions/<region>/<name>-<tag>), επίσης paste του source ----
//  Πίνακας ανά queue : .content[data-tab-id="championsData-<queue>"] table.summoner_champions_details_table
//  Στήλες (από τα <th>, διαφέρουν ανά queue): Champion, Played, Winrate, KDA, CS / min, Gold / min, Pentakills, Rank
//  Champion          : .name, img[class^=champion-<id>-], a[href*="/summoner/champions/<slug>/"]
//  Mastery           : tooltip του .requireTooltip ("Mastery Level N", "Points: X")
//  Played / Winrate  : progressBar[data-value] (το winrate είναι 0..1)
//  KDA               : .kills / .deaths / .assists (μέσοι όροι ανά game)
//  Rank              : <strong> (παγκόσμια θέση στον champion) και .regionalRank "(EUNE: N)"
const isChampionsPage = html => /summoner_champions_details_table/.test(html);

function parseChampions(html, DP) {
  const doc = parseDoc(html, DP);
  const canon = doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
  const id = parseIdentity(doc);
  const m = canon.match(/\/summoner\/champions\/([a-z0-9]+)\/([^/?#]+)/i);
  if (m) {
    id.region = m[1].toLowerCase();
    if (!id.name) { const [n, t] = decodeURIComponent(m[2]).split(/-(?=[^-]+$)/); id.name = n; id.tag = t || ""; }
  }
  if (!id.name) {
    const t = (doc.querySelector("title")?.textContent || "").match(/^(.+?)#(\S+)\s*\((\w+)\)/);
    if (t) Object.assign(id, { name: t[1].trim(), tag: t[2], region: id.region || t[3].toLowerCase() });
  }
  const queues = {};
  doc.querySelectorAll('.content[data-tab-id^="championsData-"]').forEach(pane => {
    const q = pane.dataset.tabId.replace("championsData-", "");
    const table = pane.querySelector("table.summoner_champions_details_table");
    if (!table) return;
    const rows = [...table.querySelectorAll("tr")];
    const head = rows.shift()?.querySelectorAll("th") || [];
    const col = {};
    [...head].forEach((th, i) => { const t = th.textContent.trim().toLowerCase(); if (t) col[t] = i; });
    const cell = (tds, name) => (col[name] != null ? tds[col[name]] : null);
    const list = [];
    for (const tr of rows) {
      const tds = tr.querySelectorAll(":scope > td");
      if (tds.length < 3) continue;
      const c0 = tds[0], tip = c0.querySelector(".requireTooltip")?.getAttribute("tooltip") || "";
      const games = num(cell(tds, "played")?.querySelector("progressBar, progressbar")?.getAttribute("data-value") ?? cell(tds, "played")?.dataset.sortValue) || 0;
      const wrEl = cell(tds, "winrate")?.querySelector("progressBar, progressbar");
      const wr = wrEl ? num(wrEl.getAttribute("data-value")) : null;
      const k = cell(tds, "kda");
      const avg = k ? { k: num(txt(k, ".kills")), d: num(txt(k, ".deaths")), a: num(txt(k, ".assists")) } : null;
      const rk = cell(tds, "rank");
      list.push({
        name: txt(c0, ".name"),
        key: num((c0.querySelector('img[class*="champion-"]')?.className.match(/champion-(\d+)-/) || [])[1]),
        slug: (c0.querySelector("a")?.getAttribute("href") || "").match(/\/summoner\/champions\/([^/]+)\//)?.[1] || "",
        games, wr, wins: wr == null ? null : Math.round(games * wr),
        kda: avg && avg.k != null ? avg : null,
        kdaRatio: avg && avg.k != null ? (avg.k + avg.a) / Math.max(1, avg.d) : null,
        csMin: num(cell(tds, "cs / min")?.textContent),
        goldMin: num(cell(tds, "gold / min")?.textContent),
        pentas: num(cell(tds, "pentakills")?.textContent),
        rank: num(rk?.querySelector("strong")?.textContent),
        regionalRank: num((txt(rk, ".regionalRank").match(/:\s*([\d,]+)/) || [])[1]),
        mastery: num((tip.match(/Mastery Level\s*(\d+)/i) || [])[1]),
        masteryPts: num((tip.match(/Points:\s*([\d,]+)/i) || [])[1]),
      });
    }
    queues[q] = list.filter(c => c.name);
  });
  return { ...id, queues };
}

// Συμβατότητα: μόνο rank/LP/W/L ενός queue
function parseSummoner(html, queue, DP) {
  return parseRanked(parseDoc(html, DP), queue);
}

if (typeof module !== "undefined") module.exports = { parseProfile, parseSummoner, lpFromMatches, parseChampions, isChampionsPage };

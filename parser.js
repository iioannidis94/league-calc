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

function parseMatches(doc) {
  return [...doc.querySelectorAll(".lolg-mh__row")].map(r => {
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

// Πλήρης ανάλυση προφίλ
function parseProfile(html, DP) {
  const doc = parseDoc(html, DP);
  const queues = parseQueues(doc);
  const matches = parseMatches(doc);
  const played = matches.filter(m => m.result !== "remake" && m.csMin != null && m.seconds > 300);
  const csMin = played.length ? played.reduce((s, m) => s + m.csMin, 0) / played.length : null;
  return { ...parseIdentity(doc), ranked: { solo: parseRanked(doc, "solo"), flex: parseRanked(doc, "flex") }, queues, matches, csMin };
}

// Συμβατότητα: μόνο rank/LP/W/L ενός queue
function parseSummoner(html, queue, DP) {
  return parseRanked(parseDoc(html, DP), queue);
}

if (typeof module !== "undefined") module.exports = { parseProfile, parseSummoner };

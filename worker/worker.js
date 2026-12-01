// Cloudflare Worker proxy για το Riot API. Βάλε το key ως secret: `wrangler secret put RIOT_KEY`
// Χρήση: GET /?name=bronziesHD&tag=midif&platform=eun1&count=20
const ROUTING = { eun1: "europe", euw1: "europe", tr1: "europe", ru: "europe", na1: "americas", br1: "americas", la1: "americas", la2: "americas", kr: "asia", jp1: "asia", oc1: "sea" };
const CORS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const TIERS = { IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3, PLATINUM: 4, EMERALD: 5, DIAMOND: 6, MASTER: 7, GRANDMASTER: 7, CHALLENGER: 7 };
const DIVS = { IV: 0, III: 1, II: 2, I: 3 };

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: { ...CORS, "Access-Control-Allow-Headers": "*" } });
    const u = new URL(req.url);
    const name = u.searchParams.get("name"), tag = u.searchParams.get("tag");
    const platform = u.searchParams.get("platform") || "eun1";
    const count = Math.min(30, Math.max(1, +u.searchParams.get("count") || 20));
    const region = ROUTING[platform];
    if (!name || !tag || !region) return json({ error: "bad params" }, 400);

    const riot = async (host, path) => {
      const r = await fetch(`https://${host}.api.riotgames.com${path}`, {
        headers: { "X-Riot-Token": env.RIOT_KEY },
        cf: { cacheTtl: 120, cacheEverything: true },
      });
      if (!r.ok) throw Object.assign(new Error(`Riot ${r.status}`), { status: r.status });
      return r.json();
    };

    try {
      const acc = await riot(region, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`);
      const [entries, ids] = await Promise.all([
        riot(platform, `/lol/league/v4/entries/by-puuid/${acc.puuid}`),
        riot(region, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?queue=420&count=${count}`),
      ]);
      const solo = entries.find(e => e.queueType === "RANKED_SOLO_5x5") || null;
      const matches = await Promise.all(ids.map(id => riot(region, `/lol/match/v5/matches/${id}`).catch(() => null)));

      const champs = {};
      let w = 0, l = 0;
      for (const m of matches) {
        const p = m?.info?.participants?.find(x => x.puuid === acc.puuid);
        if (!p) continue;
        const c = (champs[p.championName] ??= { champion: p.championName, games: 0, wins: 0, k: 0, d: 0, a: 0 });
        c.games++; c.k += p.kills; c.d += p.deaths; c.a += p.assists;
        if (p.win) { c.wins++; w++; } else l++;
      }
      const champions = Object.values(champs)
        .map(c => ({ ...c, winrate: c.wins / c.games, kda: (c.k + c.a) / Math.max(1, c.d) }))
        .sort((a, b) => b.games - a.games);

      return json({
        player: `${acc.gameName}#${acc.tagLine}`,
        rank: solo && {
          tier: TIERS[solo.tier], tierName: solo.tier, div: DIVS[solo.rank], lp: solo.leaguePoints,
          wins: solo.wins, losses: solo.losses,
        },
        recent: { games: w + l, wins: w, losses: l },
        champions,
      });
    } catch (e) {
      return json({ error: e.message }, e.status || 500);
    }
  },
};

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: CORS });

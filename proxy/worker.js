// Μικρός proxy για το Test lab του league-calc (Cloudflare Worker, δωρεάν plan).
// Κατεβάζει μόνο σελίδες από leagueofgraphs / mobalytics και προσθέτει CORS header για το site σου.
//
// Στήσιμο:
//   1. dash.cloudflare.com → Workers & Pages → Create → Worker → επικόλλησε αυτό το αρχείο → Deploy
//   2. Βάλε στο ALLOW_ORIGIN το URL του site σου (π.χ. https://iioannidis94.github.io)
//   3. Στο Test lab: Τρόπος «Δικός μου proxy» και URL https://<όνομα>.<λογαριασμός>.workers.dev
// Χρήση: GET https://<worker>/?url=<πλήρες URL σελίδας>

const ALLOW_HOSTS = ["www.leagueofgraphs.com", "leagueofgraphs.com", "mobalytics.gg"];
const ALLOW_ORIGIN = ["https://iioannidis94.github.io", "http://localhost:3000", "http://localhost:8765"];
const CACHE_SECONDS = 120; // μικρό cache για να μη χτυπάμε τα sites σε κάθε refresh

export default {
  async fetch(req) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOW_ORIGIN.includes(origin) ? origin : ALLOW_ORIGIN[0],
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      Vary: "Origin",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "GET") return new Response("Method not allowed", { status: 405, headers: cors });

    let target;
    try { target = new URL(new URL(req.url).searchParams.get("url") || ""); }
    catch { return new Response("Λείπει ή είναι λάθος το ?url=", { status: 400, headers: cors }); }
    if (target.protocol !== "https:" || !ALLOW_HOSTS.includes(target.hostname)) {
      return new Response("Επιτρέπονται μόνο leagueofgraphs / mobalytics", { status: 403, headers: cors });
    }

    const r = await fetch(target.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
    });
    return new Response(r.body, {
      status: r.status,
      headers: { ...cors, "Content-Type": r.headers.get("Content-Type") || "text/html; charset=utf-8", "Cache-Control": `public, max-age=${CACHE_SECONDS}` },
    });
  },
};

const TIERS = ["Iron","Bronze","Silver","Gold","Platinum","Emerald","Diamond","Master","Grandmaster","Challenger"];
const DIVS = ["IV","III","II","I"];
const APEX = 7; // Master+ δεν έχουν divisions
const SHIELD_GAMES = 10, APEX_SHIELD_GAMES = 3;

// Συνολικά LP -> {tier, div, lp}
function fromTotal(t) {
  t = Math.max(0, Math.round(t));
  if (t >= APEX * 400) return { tier: APEX, div: 0, lp: t - APEX * 400 };
  return { tier: Math.floor(t / 400), div: Math.floor((t % 400) / 100), lp: t % 100 };
}
function toTotal(tier, div, lp) {
  return tier >= APEX ? APEX * 400 + lp : tier * 400 + div * 100 + lp;
}
// Όρια Grandmaster / Challenger σε LP πάνω από το Master. Αλλάζουν ανά region και καθημερινά (ladder),
// οπότε τα ορίζεις στις Ρυθμίσεις. Χωρίς όρια όλα δείχνουν «Master+»
const APEX_CUT = { gm: null, ch: null };
try { if (typeof localStorage !== "undefined") Object.assign(APEX_CUT, JSON.parse(localStorage.getItem("lolApexCut")) || {}); } catch {}
const apexName = lp => APEX_CUT.ch != null && lp >= APEX_CUT.ch ? "Challenger"
  : APEX_CUT.gm != null && lp >= APEX_CUT.gm ? "Grandmaster"
  : APEX_CUT.gm != null || APEX_CUT.ch != null ? "Master" : "Master+";
const label = t => {
  const r = fromTotal(t);
  return r.tier >= APEX ? `${apexName(r.lp)} ${r.lp} LP` : `${TIERS[r.tier]} ${DIVS[r.div]} ${r.lp} LP`;
};

// Κανόνες Riot: χωρίς promo series. Μέσα στο tier, χάνοντας στο 0 LP πέφτεις division αμέσως (τα LP μεταφέρονται).
// Πτώση tier: με shield μένεις στο 0 LP του IV, αλλιώς προσγείωση στο I του κάτω tier με "landing" LP.
function applyLoss(cur, d, shield = 0, landing = 50) {
  const nt = cur - d;
  const t = fromTotal(cur).tier;
  const start = t >= APEX ? APEX * 400 : t * 400;
  if (nt >= start || start === 0) return Math.max(0, nt);
  if (shield > 0) return start;
  return start - 100 + Math.min(99, Math.max(0, landing));
}
// Νέο shield μετά από game: promotion σε tier το ξεκινά, αλλιώς μειώνεται
function nextShield(before, after, shield) {
  if (fromTotal(after).tier > fromTotal(before).tier) return after >= APEX * 400 ? APEX_SHIELD_GAMES : SHIELD_GAMES;
  return Math.max(0, shield - 1);
}

if (typeof module !== "undefined") module.exports = { TIERS, DIVS, APEX, APEX_CUT, fromTotal, toTotal, label, applyLoss, nextShield };

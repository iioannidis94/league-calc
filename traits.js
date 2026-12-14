// ---- Βαθμολογία champion για climb: στατιστική σιγουριά + δυναμικό στο soloQ ----
//
// 1) Σίγουρο WR: το WR «τραβιέται» προς τον μέσο όρο σου (βάρος SHRINK_GAMES) και μετά παίρνουμε το κάτω όριο
//    (≈84%, z = 1). Έτσι 12-5 (70%) σε 17 games μετράει λιγότερο από 217-167 (56.5%) σε 384 games.
// 2) Δυναμικό soloQ: αρχέτυπο ανά champion με βαθμό 1-5 για το πόσο «κουβαλάει» σε ασυντόνιστο soloQ.
//    Είναι εκτίμηση, όχι data: το βάρος ρυθμίζεται (0 = μόνο στατιστικά) και το αρχέτυπο αλλάζει ανά champion.
//    Κάθε βαθμός πάνω/κάτω από το 3 = ±1% WR × βάρος.

const ARCH = {
  split:    { name: "Splitpush / duelist", soloq: 4.5, tip: "Κερδίζει μόνος του side lane και τραβάει πίεση, δεν χρειάζεται συντονισμό" },
  hyper:    { name: "Hypercarry",          soloq: 4,   tip: "Αν φτάσει late, κερδίζει fights μόνος. Τα soloQ games τραβάνε συχνά σε μάκρος" },
  assassin: { name: "Assassin / pick",     soloq: 4,   tip: "Βγάζει στόχους μόνος και τιμωρεί λάθη θέσης, που είναι συχνά στο soloQ" },
  aoe:      { name: "AoE teamfight",       soloq: 4,   tip: "Ένα καλό ult γυρίζει ολόκληρο fight (wombo), ακόμα και με χαοτική ομάδα" },
  skirm:    { name: "Skirmisher",          soloq: 4,   tip: "Κερδίζει μικρά fights και skirmishes, παίζει γύρω από objectives" },
  jugg:     { name: "Juggernaut / bruiser", soloq: 3.5, tip: "Ανθεκτικός και αυτάρκης, συγχωρεί λάθη" },
  mage:     { name: "Control / burst mage", soloq: 3.5, tip: "Ισχυρό waveclear και damage, θέλει θέση και ομάδα να παίξει μπροστά" },
  catch:    { name: "Catch / hook",        soloq: 3.5, tip: "Ένα hook = ένα kill, δημιουργεί μόνος του ευκαιρίες" },
  marks:    { name: "Marksman",            soloq: 3,   tip: "Μεγάλο damage αλλά εξαρτάται από peel και ομάδα" },
  engage:   { name: "Engage tank",         soloq: 3,   tip: "Ξεκινάει fights, αλλά θέλει ομάδα που ακολουθεί" },
  poke:     { name: "Poke / artillery",    soloq: 3,   tip: "Φθείρει πριν τα fights, θέλει ομάδα που ξέρει να το εκμεταλλευτεί" },
  ench:     { name: "Enchanter",           soloq: 2.5, tip: "Πολλαπλασιάζει τον carry του, αλλά δεν κουβαλάει μόνος" },
  warden:   { name: "Warden / peel",       soloq: 2,   tip: "Προστατεύει άλλους, σχεδόν καθόλου αυτόνομο impact" },
  unknown:  { name: "Άγνωστο",             soloq: 3,   tip: "Δεν υπάρχει στη λίστα, διάλεξε τύπο" },
};

// Κύριο αρχέτυπο ανά champion (ονόματα όπως στο leagueofgraphs). Δική μου εκτίμηση, άλλαξέ τα από τον πίνακα.
const CHAMP_ARCH = {
  "Aatrox": "jugg", "Ahri": "assassin", "Akali": "assassin", "Akshan": "assassin", "Alistar": "engage", "Ambessa": "skirm", "Amumu": "aoe", "Anivia": "mage",
  "Annie": "aoe", "Aphelios": "hyper", "Ashe": "marks", "Aurelion Sol": "hyper", "Aurora": "mage", "Azir": "hyper", "Bard": "catch", "Bel'Veth": "skirm",
  "Blitzcrank": "catch", "Brand": "aoe", "Braum": "warden", "Briar": "skirm", "Caitlyn": "marks", "Camille": "split", "Cassiopeia": "mage", "Cho'Gath": "jugg",
  "Corki": "marks", "Darius": "jugg", "Diana": "aoe", "Dr. Mundo": "jugg", "Draven": "marks", "Ekko": "assassin", "Elise": "assassin", "Evelynn": "assassin",
  "Ezreal": "poke", "Fiddlesticks": "aoe", "Fiora": "split", "Fizz": "assassin", "Galio": "aoe", "Gangplank": "hyper", "Garen": "jugg", "Gnar": "aoe",
  "Gragas": "engage", "Graves": "skirm", "Gwen": "split", "Hecarim": "skirm", "Heimerdinger": "poke", "Hwei": "mage", "Illaoi": "split", "Irelia": "split",
  "Ivern": "ench", "Janna": "ench", "Jarvan IV": "aoe", "Jax": "split", "Jayce": "poke", "Jhin": "marks", "Jinx": "hyper", "K'Sante": "engage", "Kai'Sa": "hyper",
  "Kalista": "marks", "Karma": "ench", "Karthus": "aoe", "Kassadin": "hyper", "Katarina": "assassin", "Kayle": "hyper", "Kayn": "skirm", "Kennen": "aoe",
  "Kha'Zix": "assassin", "Kindred": "skirm", "Kled": "skirm", "Kog'Maw": "hyper", "LeBlanc": "assassin", "Lee Sin": "skirm", "Leona": "engage", "Lillia": "aoe",
  "Lissandra": "aoe", "Lucian": "marks", "Lulu": "ench", "Lux": "mage", "Malphite": "aoe", "Malzahar": "mage", "Maokai": "engage", "Master Yi": "hyper",
  "Mel": "mage", "Milio": "ench", "Miss Fortune": "aoe", "Mordekaiser": "jugg", "Morgana": "catch", "Naafiri": "assassin", "Nami": "ench", "Nasus": "split",
  "Nautilus": "catch", "Neeko": "aoe", "Nidalee": "assassin", "Nilah": "hyper", "Nocturne": "assassin", "Nunu & Willump": "engage", "Olaf": "jugg",
  "Orianna": "aoe", "Ornn": "engage", "Pantheon": "assassin", "Poppy": "warden", "Pyke": "catch", "Qiyana": "assassin", "Quinn": "split", "Rakan": "engage",
  "Rammus": "engage", "Rek'Sai": "skirm", "Rell": "engage", "Renata Glasc": "ench", "Renekton": "jugg", "Rengar": "assassin", "Riven": "skirm", "Rumble": "aoe",
  "Ryze": "hyper", "Samira": "hyper", "Sejuani": "engage", "Senna": "marks", "Seraphine": "aoe", "Sett": "jugg", "Shaco": "assassin", "Shen": "split",
  "Shyvana": "skirm", "Singed": "jugg", "Sion": "engage", "Sivir": "marks", "Skarner": "engage", "Smolder": "hyper", "Sona": "ench", "Soraka": "ench",
  "Swain": "jugg", "Sylas": "skirm", "Syndra": "mage", "Tahm Kench": "warden", "Taliyah": "mage", "Talon": "assassin", "Taric": "warden", "Teemo": "split",
  "Thresh": "catch", "Tristana": "hyper", "Trundle": "split", "Tryndamere": "split", "Twisted Fate": "mage", "Twitch": "hyper", "Udyr": "skirm", "Urgot": "jugg",
  "Varus": "poke", "Vayne": "hyper", "Veigar": "mage", "Vel'Koz": "poke", "Vex": "mage", "Vi": "skirm", "Viego": "skirm", "Viktor": "mage", "Vladimir": "hyper",
  "Volibear": "jugg", "Warwick": "skirm", "Wukong": "aoe", "Xayah": "marks", "Xerath": "poke", "Xin Zhao": "skirm", "Yasuo": "skirm", "Yone": "skirm",
  "Yorick": "split", "Yunara": "marks", "Yuumi": "ench", "Zac": "engage", "Zed": "assassin", "Zeri": "hyper", "Ziggs": "poke", "Zilean": "ench", "Zoe": "poke", "Zyra": "mage",
};

const TRAITS_KEY = "lolChampTraits";
const TRAITS = Object.assign({ w: 1, z: 1, kw: 1, over: {} }, (() => { try { return JSON.parse(localStorage.getItem(TRAITS_KEY)) || {}; } catch { return {}; } })());
const saveTraits = () => { try { localStorage.setItem(TRAITS_KEY, JSON.stringify(TRAITS)); } catch {} };

const archOf = name => TRAITS.over[name] || CHAMP_ARCH[name] || "unknown";
// Το δυναμικό μετράει περισσότερο σε χαμηλά elo (λιγότερος συντονισμός, ο carry/splitpusher κερδίζει μόνος)
// και λιγότερο σε υψηλά (οι ομάδες τιμωρούν, οι engage/enchanters αποδίδουν καλύτερα)
function eloFactor(cur) {
  if (cur == null) return 1;
  if (cur < 1600) return 1.25;   // Iron – Gold
  if (cur < 2400) return 1;      // Platinum – Emerald
  if (cur < 2800) return 0.8;    // Diamond
  return 0.6;                    // Master+
}
const curElo = () => (typeof S !== "undefined" && S ? S.cur : null);
// Διόρθωση WR από το δυναμικό: ±1% ανά βαθμό γύρω από το 3, επί το βάρος και τον συντελεστή elo
const potAdjOf = name => (ARCH[archOf(name)].soloq - 3) * 0.01 * TRAITS.w * eloFactor(curElo());

// Όλα τα νούμερα για έναν champion: wins/games του, μέσο WR σου (base)
//   adj   = αναμενόμενο WR (για «games για στόχο»)
//   lb    = σίγουρο WR (κάτω όριο, για κατάταξη)
//   pot   = διόρθωση από το αρχέτυπο
//   score = lb + pot → με αυτό διαλέγουμε «καλύτερο για climb»
//   perf  = διόρθωση από το KDA του champion σε σχέση με τον μέσο όρο σου (βλ. kdaProfile / kdaPerf)
function champScore(wins, games, base, name, perf = 0) {
  const n = games + SHRINK_GAMES, adj = (wins + SHRINK_GAMES * base) / n;
  const lb = Math.max(0, adj - TRAITS.z * Math.sqrt(adj * (1 - adj) / n));
  const pot = potAdjOf(name);
  return { adj, lb, pot, perf, score: lb + pot + perf, arch: archOf(name) };
}

// ---- KDA ανά champion: θετικά / αρνητικά σε σχέση με τον δικό σου μέσο όρο ----
// Σύγκριση μέσα στην ίδια ομάδα ρόλου, ώστε τα supports να μη «χάνουν» στα kills από τους carries.
const SUPPORT_ARCH = new Set(["ench", "warden", "catch", "engage"]);
const roleGroup = name => (SUPPORT_ARCH.has(archOf(name)) ? "sup" : "carry");
const KDA_CONF_GAMES = 20; // με τόσα games το KDA μετράει στο μισό

// Μέσοι όροι (σταθμισμένοι με τα games) ανά ομάδα ρόλου από τη λίστα champions ενός queue
function kdaProfile(list) {
  const make = l => {
    const g = l.reduce((t, c) => t + c.games, 0);
    if (!g) return null;
    const w = f => l.reduce((t, c) => t + f(c) * c.games, 0) / g;
    return { k: w(c => c.kda.k), d: w(c => c.kda.d), a: w(c => c.kda.a), games: g, n: l.length };
  };
  const ok = list.filter(c => c.kda && c.kda.k != null && c.games);
  const all = make(ok), out = { all };
  for (const grp of ["carry", "sup"]) {
    const l = ok.filter(c => roleGroup(c.name) === grp), p = make(l);
    out[grp] = p && p.n >= 2 && p.games >= 20 ? p : all; // λίγα data στην ομάδα → σύγκριση με όλους
  }
  return out;
}
// Διόρθωση score και λίστα θετικών/αρνητικών για έναν champion
function kdaPerf(c, prof) {
  const ref = prof?.[roleGroup(c.name)];
  if (!c.kda || c.kda.k == null || !ref || !c.games) return { perf: 0, pros: [], cons: [] };
  const { k, d, a } = c.kda, rel = (x, y) => (y ? x / y - 1 : 0);
  const ratio = (k + a) / Math.max(1, d), refRatio = (ref.k + ref.a) / Math.max(1, ref.d);
  const m = 0.6 * rel(ratio, refRatio) + 0.4 * -rel(d, ref.d);   // καλύτερο KDA ratio και λιγότερα deaths = θετικό
  const conf = c.games / (c.games + KDA_CONF_GAMES);
  const perf = Math.max(-0.02, Math.min(0.02, m * 0.05)) * conf * TRAITS.kw;
  const pros = [], cons = [], T = 0.08, sup = roleGroup(c.name) === "sup";
  if (rel(k, ref.k) > T) pros.push("πολλά kills"); else if (!sup && rel(k, ref.k) < -T) cons.push("λίγα kills");
  if (rel(a, ref.a) > T) pros.push("πολλά assists"); else if (rel(a, ref.a) < -T) cons.push("λίγα assists");
  if (rel(d, ref.d) < -T) pros.push("λίγα deaths"); else if (rel(d, ref.d) > T) cons.push("πολλά deaths");
  return { perf, pros, cons, ratio, refRatio };
}

// Σύντομα σημάδια για πίνακες: +K +A +D (λίγα deaths) / −K −A −D (πολλά deaths)
const kdaMarks = c => [...(c.pros || []).map(x => `<span class="pos">+${x.includes("kills") ? "K" : x.includes("assists") ? "A" : "D"}</span>`),
  ...(c.cons || []).map(x => `<span class="neg">−${x.includes("kills") ? "K" : x.includes("assists") ? "A" : "D"}</span>`)].join("");

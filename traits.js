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
const TRAITS = Object.assign({ w: 1, z: 1, over: {} }, (() => { try { return JSON.parse(localStorage.getItem(TRAITS_KEY)) || {}; } catch { return {}; } })());
const saveTraits = () => { try { localStorage.setItem(TRAITS_KEY, JSON.stringify(TRAITS)); } catch {} };

const archOf = name => TRAITS.over[name] || CHAMP_ARCH[name] || "unknown";
// Διόρθωση WR από το δυναμικό: ±1% ανά βαθμό γύρω από το 3, επί το βάρος
const potAdjOf = name => (ARCH[archOf(name)].soloq - 3) * 0.01 * TRAITS.w;

// Όλα τα νούμερα για έναν champion: wins/games του, μέσο WR σου (base)
//   adj   = αναμενόμενο WR (για «games για στόχο»)
//   lb    = σίγουρο WR (κάτω όριο, για κατάταξη)
//   pot   = διόρθωση από το αρχέτυπο
//   score = lb + pot → με αυτό διαλέγουμε «καλύτερο για climb»
function champScore(wins, games, base, name) {
  const n = games + SHRINK_GAMES, adj = (wins + SHRINK_GAMES * base) / n;
  const lb = Math.max(0, adj - TRAITS.z * Math.sqrt(adj * (1 - adj) / n));
  const pot = potAdjOf(name);
  return { adj, lb, pot, score: lb + pot, arch: archOf(name) };
}

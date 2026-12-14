# LoL Rank Calculator

Ο βοηθός για τα γρήγορα stats με μια ματιά: πόσα wins θέλεις για τον στόχο, ποιον champion να παίξεις, πότε και με ποιους κερδίζεις, και πώς πας στον χρόνο. Είναι στατικό site (HTML/CSS/JS, χωρίς backend και χωρίς frameworks). Τα δεδομένα έρχονται με **paste του source** από το leagueofgraphs και μένουν μόνο στον browser σου.

## Γρήγορη εκκίνηση
1. Άνοιξε το προφίλ σου στο [leagueofgraphs](https://www.leagueofgraphs.com), πάτα **Ctrl+U**, μετά **Ctrl+A → Ctrl+C**.
2. Στο site πάτα **Ctrl+V οπουδήποτε** (ή «Import»). Γεμίζουν rank, LP, W/L, LP ανά game, champions, τελευταία games και duo, και για τα δύο queues.
3. (Προαιρετικά) Κάνε το ίδιο με το tab **Champions** του προφίλ, για το champion pool.
4. Βάλε στόχο (κλικ στον στόχο στο hero) και έχεις τα wins που χρειάζεσαι.

Κάθε επόμενο paste ενημερώνει τα νούμερα, προσθέτει τα νέα games στο ιστορικό (χωρίς διπλά) και κρατά στιγμιότυπο για την πρόοδο.

## Τι βλέπεις στη σελίδα
| Περιοχή | Τι δείχνει |
|---|---|
| **Top bar** | Summoner (ανά ομάδα), Summoners, Σύγκριση, Solo/Duo ↔ Flex, Import, ⚙ Ρυθμίσεις |
| **Hero** | Rank → στόχος · **wins για τον στόχο** (WR σεζόν / πρόσφατα / 50% / 55% / δικό σου) · ώρες και «≥X wins στα επόμενα 20» · LP ανά win/loss (επεξεργάσιμα) · πιθανότητα σε N games · MMR vs rank |
| **Coach** | Παίξε / απόφυγε, WR στα blind picks, φόρμα, «σταμάτα» μετά από losses |
| **Grid** | Session (+Win/+Loss, sparkline, streak) · Champions & lanes · Τελευταία games |
| **Champion pool** | Score για climb ανά champion, συμπεράσματα, games/wins για τον στόχο |
| **Συνήθειες & duo** | WR ανά μέρα, ώρα, game της ημέρας, μετά από losses · με ποιους παίζεις |
| **Πρόοδος** | Γράφημα rank στον χρόνο, αλλαγές ανά paste, πορεία champions |
| **Κλειστά** | Προσομοίωση, wins ανά winrate (με πιθανότητα), ιστορικό sessions, σεζόν & MMR, roster |

Όλα τα νούμερα είναι ανά summoner και ανά queue, και ξαναϋπολογίζονται αμέσως όταν αλλάζεις στόχο, LP ή rank.

## Import από leagueofgraphs
Μόνο paste: ο browser δεν επιτρέπει σε ένα στατικό site να κατεβάσει μόνο του τη σελίδα (CORS / Cloudflare). Το site καταλαβαίνει μόνο του ποια σελίδα του έδωσες:

- **Σελίδα προφίλ** (`parseProfile`): rank/LP και W/L ανά queue · games/WR/KDA ανά queue · champions και ρόλοι · τα τελευταία games με **μοναδικό id και ώρα**, αποτέλεσμα, KDA, CS, KP, LP · μέσο CS/min · **«Recently played with»** ανά queue (games και WR μαζί).
- **Σελίδα Champions** (`parseChampions`): ανά queue και champion games, WR, μέσο K/D/A, CS/min, Gold/min, pentakills, rank στον champion (παγκόσμιο και region) και mastery.

Οι selectors είναι τεκμηριωμένοι στην αρχή του `parser.js`.

## Λειτουργίες

### Στόχος, LP και πιθανότητες
- **Wins για τον στόχο** με επιλογή WR: σεζόν, πρόσφατα (τελευταία 20), 50%, 55% ή «άλλο» (δικό σου, π.χ. 53%, για «τι αν»). Δείχνει και ώρες παιχνιδιού (από τη μέση διάρκεια game) και «≥X wins στα επόμενα 20».
- **LP ανά win / loss: import και με το χέρι.** Τα +X / −Y στο hero είναι πεδία, χωριστά ανά queue.
  - Το import ενημερώνει όποια πλευρά βρει.
  - Η χειροκίνητη τιμή μετράει μέχρι το επόμενο import που φέρνει τιμή για εκείνη την πλευρά.
  - Φαίνεται η πηγή ανά πλευρά, και «γράψε το» όπου λείπει.
  - Προαιρετικό **κλείδωμα** και **↺ από import**.
- **Τάση LP:** σύγκριση νεότερων με παλαιότερα games.
- **Κανόνες rank:** demotion shield (~10 games μετά από promotion, 3 στο Master) και πτώση division στο 0 LP με μεταφορά LP. Μετά το shield, πτώση tier στο I με ρυθμιζόμενα LP (25/50/75). Χωρίς promo series.
- **Πιθανότητα** να πιάσεις τον στόχο σε N games (Monte Carlo με shields και πτώσεις), στο hero και ανά winrate στον πίνακα «Wins ανά winrate».
- **Προσομοίωση:** «κερδίζω X από τα επόμενα Y» και games/μέρα για στόχο με ημερομηνία.
- **Master / Grandmaster / Challenger:** όρια σε LP στις Ρυθμίσεις, γιατί αλλάζουν ανά region και καθημερινά. Χωρίς όρια όλα είναι «Master+».
- **MMR (εκτίμηση):** από τη διαφορά LP/win − LP/loss, με εύρος και wins ώσπου MMR = rank.

### Session και roster
- +Win / +Loss / Undo / Dodge (−5), LP του session, sparkline, streak (από το ιστορικό games όταν το session είναι άδειο) και tilt warning.
- Το Reset session αποθηκεύει το session (W/L, dodges, LP, rank) με γράφημα LP ανά session.
- **Roster:** έως 3 picks ανά lane με εικόνα και W/L, και προαιρετικά ενημερώνει και το rank. Οι εικόνες έρχονται από το Data Dragon της Riot ή τοπικά από το `champions/` (`node scripts/fetch-champions.mjs`).

### Champions: score για climb
Ο «καλύτερος για climb» δεν βγαίνει από το σκέτο WR. Βγαίνει από το **score = σίγουρο WR + δυναμικό soloQ + KDA**:
- **Σίγουρο WR:** το WR «τραβιέται» προς τον μέσο όρο σου όταν τα games είναι λίγα (βάρος 15 games) και παίρνουμε το κάτω όριο (≈84%). Έτσι 70% σε 17 games < 56% σε 400. Ρύθμιση «Σιγουριά».
- **Δυναμικό soloQ** (`traits.js`): αρχέτυπο ανά champion (~170) με βαθμό 1-5:

  | Βαθμός | Αρχέτυπα |
  |---|---|
  | 4.5 | Splitpush |
  | 4 | Hypercarry / Assassin / AoE teamfight / Skirmisher |
  | 3.5 | Juggernaut / Mage / Catch |
  | 3 | Marksman / Engage / Poke |
  | 2.5 | Enchanter |
  | 2 | Warden |

  - Κάθε βαθμός πάνω/κάτω από το 3 μετράει ±1% WR.
  - Η επίδραση αλλάζει με το elo: ×1.25 έως Gold, ×1 Plat–Emerald, ×0.8 Diamond, ×0.6 Master+.
  - Είναι **εκτίμηση**, γι' αυτό υπάρχει ρυθμιζόμενο βάρος (0 = μόνο stats) και το αρχέτυπο οποιουδήποτε champion αλλάζει από τον πίνακα.
- **KDA ανά champion:** σύγκριση με τον μέσο όρο σου **στον ίδιο ρόλο** (carries με carries, supports με supports).
  - Στον πίνακα: +K / +A / +D (λίγα deaths) και −K / −A / −D.
  - Επίδραση έως ±2% στο score, που μεγαλώνει με τα games. Ρυθμιζόμενο βάρος.
- **Για στόχο:** games · wins αν παίζεις μόνο αυτόν τον champion ή αυτό το lane, με το ίδιο score.
- **Συμπεράσματα:**
  - καλύτεροι για climb, και ποιοι σε κρατάνε πίσω (με τα LP που κόστισαν)
  - WR στα blind picks (<5 games)
  - πόσο συγκεντρωμένο είναι το pool
  - καλύτερο/χειρότερο KDA για τον ρόλο
  - champions με υψηλό WR σε λίγα games
  - ποιοι αξίζουν περισσότερα games

### Συνήθειες & duo
Από το **μόνιμο ιστορικό games**: κάθε paste προσθέτει τα νέα games με βάση το id τους, οπότε τα ίδια games δεν μετράνε δύο φορές. Το ιστορικό κρατά έως 1500 games ανά summoner.
- **WR ανά μέρα** (Δευ–Κυρ) και **ανά ώρα** (νύχτα / πρωί / απόγευμα / βράδυ).
- **WR ανά game της ημέρας** (1ο, 2ο, 3ο, 4ο+ μέσα στο session) και **μετά από** win / 1 loss / 2+ losses (tilt).
- Συμπεράσματα, π.χ. «Μετά από 2+ losses: 30%. Σταμάτα μετά το 2ο loss». Το ίδιο εμφανίζεται και στο coach όταν είσαι σε 2 losses στη σειρά.
- **Duo:** από το «Recently played with» της σεζόν: games και WR μαζί με κάθε φίλο, και η διαφορά από το WR σου.

Όσο περισσότερα paste κάνεις σε διαφορετικές μέρες, τόσο πιο αξιόπιστα γίνονται τα νούμερα (μια κατηγορία δείχνει WR από 5 games και πάνω).

### Πρόοδος
- Στιγμιότυπο ανά paste (rank, W/L, champions με K/D/A).
- Γράφημα rank στον χρόνο με τον στόχο, και αλλαγές ανά paste.
- Diff στο μήνυμα του import, π.χ. «Από χθες: 4W 1L, +54 LP · Lissandra 3-1».
- **Πορεία champions:** games, W-L και WR στο διάστημα, WR σεζόν και K/D/A «τότε → τώρα».

### Summoners και σύγκριση
- Κάθε paste δημιουργεί ή ενημερώνει έναν summoner (όνομα#tag + region) με **δικά του** δεδομένα: προφίλ, pool, στόχο, LP, sessions, ιστορικό. Τα δεδομένα είναι ξεχωριστά ανά queue.
- **Summoners** (`A`): πίνακας όλων με rank, WR, LP/game, wins για τον στόχο τους, top champion, KDA/CS. Ομάδες Εγώ / Smurf / Φίλοι. Άνοιγμα / Ανανέωση / Διαγραφή.
- **Σύγκριση** (`C`): 2+ summoners δίπλα-δίπλα σε ~50 πεδία, με το καλύτερο ανά γραμμή τονισμένο:
  - ranked
  - απόδοση σεζόν
  - πρόσφατη φόρμα
  - champion pool
  - ρόλοι
  - sessions
  - κοινοί champions

## Δεδομένα και αποθήκευση
- Όλα μένουν **τοπικά** στο `localStorage` του browser (~5 MB). Πόσο έχει γεμίσει φαίνεται στα Summoners. Τίποτα δεν στέλνεται πουθενά.
- Το site ζητά **μόνιμη αποθήκευση**, ώστε ο browser να μη σβήνει τα δεδομένα. Αν γεμίσει ο χώρος, βγαίνει μήνυμα αντί για σιωπηλή απώλεια.
- **Backup όλων / Επαναφορά:** ένα JSON με όλους τους summoners. Η επαναφορά δέχεται και τα παλιά exports ενός account.
- **Αυτόματο backup σε αρχείο** (Chrome/Edge): διαλέγεις μία φορά αρχείο στον υπολογιστή και γράφεται μετά από κάθε import.
- **PWA:** εγκατάσταση σαν εφαρμογή (Chrome/Edge: εικονίδιο στη γραμμή διευθύνσεων, κινητό: «Προσθήκη στην αρχική οθόνη») και λειτουργία offline. Ο service worker είναι network-first, οπότε οι αλλαγές στο GitHub Pages φαίνονται αμέσως.

## Συντομεύσεις
| Πλήκτρο | Ενέργεια |
|---|---|
| **Ctrl+V** (οπουδήποτε) | Import του source |
| `W` / `L` / `U` | +Win / +Loss / Undo |
| `I` | Import |
| `S` | Ρυθμίσεις |
| `A` | Summoners |
| `C` | Σύγκριση |

## Για developers
Το site χρειάζεται server (GitHub Pages ή `npx serve`), όχι άνοιγμα του `index.html` με διπλό κλικ.

| Αρχείο | Ρόλος |
|---|---|
| `index.html`, `style.css` | Σελίδα και design (σκούρο, χωρίς frameworks) |
| `rank.js` | Καθαρές συναρτήσεις rank/LP, κανόνες πτώσης, shields, όρια GM/Challenger |
| `parser.js` | `parseProfile`, `parseChampions`, `lpFromMatches` με τεκμηριωμένους selectors |
| `accounts.js` | Summoners, ιστορικό games χωρίς διπλά, backup/επαναφορά |
| `traits.js` | Αρχέτυπα champions, σίγουρο WR, δυναμικό soloQ, KDA ανά ρόλο |
| `app.js` | Calc, hero, session, ανάλυση, import, Ρυθμίσεις, backup σε αρχείο, PWA |
| `champs.js` | Champion pool και coach |
| `habits.js` | Συνήθειες & duo |
| `progress.js` | Στιγμιότυπα, γράφημα rank, πορεία champions |
| `summoners.js`, `compare.js` | Summoners και σύγκριση |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA |
| `scripts/fetch-champions.mjs` | Λήψη λίστας και εικόνων champions στο `champions/` |

**Tests:**
```
npm install
npm test                          # parser + rank (jsdom) πάνω στα tests/profile.html, tests/champions.html
npx playwright install chromium   # μία φορά
npm run test:ui                   # UI tests με Playwright: import, LP, pool, summoners/σύγκριση, συνήθειες, backup
```
Το GitHub Actions (`.github/workflows/test.yml`) τρέχει και τα δύο σε κάθε push στο `main` και σε κάθε PR.

## Roadmap
✅ = έγινε · ⬜ = μένει

### Γρήγορα stats
- ✅ Wins για τον στόχο στο hero, με επιλογή WR (σεζόν / πρόσφατα / 50% / 55% / δικό σου)
- ✅ Ώρες παιχνιδιού για τον στόχο και «≥X wins στα επόμενα 20»
- ✅ Badge για demotion shield, και πιθανότητα με shields στον πίνακα «Wins ανά winrate»
- ✅ LP ανά win/loss από το import και με το χέρι, με προαιρετικό κλείδωμα
- ✅ Master / Grandmaster / Challenger με όρια στις Ρυθμίσεις
- ⬜ Μεταβλητά LP στην προσομοίωση (η τάση ήδη φαίνεται στο hero)
- ⬜ Import των ορίων GM/Challenger από τη σελίδα ladder (paste)

### Import / δεδομένα
- ✅ Σελίδα προφίλ και σελίδα Champions με paste. Η σελίδα αναγνωρίζεται μόνη της
- ✅ Μόνιμο ιστορικό games χωρίς διπλά (id + ώρα ανά game)
- ✅ Στιγμιότυπα ανά paste, γράφημα rank, diff
- ✅ Duo από το «Recently played with»
- ✅ Winrate ανά μέρα / ώρα / game της ημέρας
- ⬜ Τα games του ιστορικού και στο session (sparkline, MMR εύρος), ώστε να μη χρειάζεται +Win/+Loss
- ⬜ Champion ανά game στο +Win/+Loss από το roster
- ⬜ Matchups: paste της σελίδας ενός champion → WR ανά αντίπαλο
- ⬜ Duo ανά περίοδο (τελευταίες 30 μέρες), που είναι ξεχωριστή σελίδα στο leagueofgraphs
- ⬜ (Μεγάλο) Fetch με όνομα#tag μέσω Riot API και δικού proxy (Cloudflare Worker / Azure Function) με το key κρυφό. Το branch `feature/fetch-lab` έχει πειραματικό lab και έτοιμο `proxy/worker.js`

### Ανάλυση
- ✅ Score για climb: σίγουρο WR + δυναμικό soloQ ανά αρχέτυπο + KDA ανά ρόλο
- ✅ Δυναμικό ανάλογα με το elo
- ✅ Coach (παίξε / απόφυγε / blind picks / φόρμα / σταμάτα μετά από losses)
- ✅ Tilt: WR μετά από 1 και 2+ losses από το ιστορικό
- ✅ Πορεία WR και K/D/A ανά champion στον χρόνο
- ✅ Σύγκριση summoners (~50 πεδία) και κοινοί champions
- ⬜ Πρόταση pick ανά lane (χρειάζεται ρόλο ανά champion: σελίδα Champions φιλτραρισμένη ανά lane)
- ⬜ Δεύτερο αρχέτυπο ανά champion και επιμέρους χαρακτηριστικά (scaling, early game, waveclear)
- ⬜ WR ανά champion σε συνδυασμό με ώρα/μέρα (π.χ. «Teemo μόνο απογεύματα»)

### Ποιότητα / UX
- ✅ Full-screen dashboard, σκούρο design, shortcuts, Ctrl+V import
- ✅ Πολλοί summoners με ομάδες, backup όλων, μόνιμη αποθήκευση, αυτόματο backup σε αρχείο
- ✅ PWA (εγκατάσταση, offline)
- ✅ UI tests με Playwright και CI σε GitHub Actions
- ⬜ Επιλογή γλώσσας EL/EN
- ⬜ Σπάσιμο του `app.js` σε ES modules (`ui/`, `storage.js`, `calc.js`), χωρίς build
- ⬜ Ενημέρωση μόνο των κομματιών που αλλάζουν στο `render()` αντί για όλη τη σελίδα
- ⬜ Αποθήκευση του ιστορικού σε IndexedDB αν ξεπεράσει το όριο του `localStorage`

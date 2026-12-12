# LoL Rank Calculator

Στατικό site (HTML/CSS/JS, χωρίς backend). Όλα τα δεδομένα μπαίνουν χειροκίνητα και αποθηκεύονται στο `localStorage`.

## Τι κάνει σήμερα
- Τωρινό rank → στόχος, LP που απομένουν.
- Wins/losses που χρειάζονται ανά winrate, με βάση τα LP ανά win/loss που βάζεις.
- Κουμπιά +Win / +Loss / Undo με progress bar.
- Wins/losses σεζόν, winrate και πρόχειρη εκτίμηση MMR.
- Dodge (−5 LP), LP του session (πράσινο/κόκκινο) και Reset session που κρατάει τα LP.
- Demotion shield: μετά από promotion σε tier (~10 games, 3 στο Master) δεν πέφτεις tier στο 0 LP. Μέσα στο tier οι ήττες στο 0 LP ρίχνουν division αμέσως (τα LP μεταφέρονται). Μετά το shield, η πτώση tier προσγειώνει στο I του κάτω tier με ρυθμιζόμενα LP (25/50/75). Δεν υπάρχουν promo series.
- Επιλογή queue (Solo/Duo ή Flex): κάθε queue έχει ξεχωριστό rank, στόχο, LP, W/L, ιστορικό και roster.

## Roster champions
Έως 3 picks ανά lane (Top/Jungle/Mid/ADC/Support), με εικόνα και W/L + winrate ανά champion (+1 Win / +1 Loss / Undo). Για παλιά games βάζεις συνολικά Games και Winrate % και τα wins/losses υπολογίζονται μόνα τους (δεν αλλάζουν το rank, και το Undo ξεκινά από την αρχή μετά από χειροκίνητη αλλαγή).
Το checkbox «ενημερώνει και το rank» περνάει το win/loss και στον υπολογιστή (το Undo του champion δεν αναιρεί το rank).

Η λίστα και οι εικόνες φορτώνουν αυτόματα από το Data Dragon της Riot (δεν θέλει key), οπότε χρειάζεται internet. Αν θες να τα έχεις τοπικά στο repo, κατέβασέ τα μία φορά (έχουν προτεραιότητα όταν υπάρχουν):

```
node scripts/fetch-champions.mjs
```

Δημιουργεί `champions/champions.json` και `champions/img/<Champion>.png`. Κάνε commit τον φάκελο `champions/`. Το site χρειάζεται server (GitHub Pages ή π.χ. `npx serve`), όχι άνοιγμα του αρχείου με διπλό κλικ.

## Τι έχει γίνει από το πλάνο
- **MMR:** αυτόματος μέσος όρος LP/Win και LP/Loss από τα τελευταία 10 games με πραγματικά LP, ρυθμιζόμενος συντελεστής (LP ανά 1 LP διαφοράς) και MMR ανά win, εύρος αβεβαιότητας (±LP).
- **Πρόοδος:** demotion shields και κανόνες πτώσης (δεν υπάρχουν promo series στο παιχνίδι), προσομοίωση «κερδίζω X από τα επόμενα Y», πιθανότητα να φτάσεις τον στόχο σε N games (Monte Carlo), games/μέρα για στόχο με ημερομηνία.
- **Ιστορικό:** κάθε Reset session αποθηκεύει το session με ημερομηνία (W/L, dodges, LP, rank), γράφημα LP ανά session, Export/Import JSON, streaks και tilt warning μετά από N losses.
- **Ποιότητα:** `rank.js` με τις καθαρές συναρτήσεις (rank/LP, κανόνες πτώσης, shield), unit tests στο `tests/` (`npm install` μία φορά για το jsdom, μετά `npm test`· το `tests/parser.test.js` τρέχει τον parser πάνω στο `tests/profile.html`), προειδοποίηση όταν ο στόχος είναι ≤ τωρινό rank.
- **MMR εύρος:** «από έως» LP διαφοράς MMR − rank, και γράφημα LP ανά game στο τρέχον session.
- **Import από leagueofgraphs (μία σελίδα, `index.html`):** κουμπί Import ή Ctrl+V οπουδήποτε στη σελίδα, Ctrl+U στο προφίλ σου στο leagueofgraphs, αντιγραφή όλου του source και επικόλληση στο πλαίσιο (μόνο paste, χωρίς fetch/proxies). Ενημερώνει αυτόματα rank/LP και W/L και στα δύο queues (Solo/Duo + Flex) ταυτόχρονα, καθώς και την ανάλυση champions/lanes· τα πεδία παραμένουν πάντα επεξεργάσιμα με το χέρι. Ο parser (`parser.js`, `parseProfile`) διαβάζει: rank/LP και W/L ανά queue, ανά queue (Solo, Flex κ.λπ.) games/win rate/μέσο KDA, champions (games, W/L, win rate, KDA), ρόλους, τα τελευταία matches (αποτέλεσμα, KDA, CS, CS/min, KP, LP) και μέσο CS/min. Οι selectors είναι τεκμηριωμένοι στην αρχή του `parser.js`.
- **Πολλά accounts:** κάθε paste αποθηκεύεται ως ξεχωριστό account (όνομα#tag + region) στο `localStorage`, με dropdown εναλλαγής και διαγραφή. Το calc και η ανάλυση δουλεύουν ανά account.
- **Ανάλυση:** καλύτερα/χειρότερα picks (≥10 games), πίνακας champions (ταξινομείται με κλικ στην επικεφαλίδα) με πράσινο/κόκκινο ανά win rate, lanes ανά games/winrate, πρόσφατα games — όλα σε μία κάρτα στην κεντρική σελίδα για γρήγορο overview.
- **UX:** μεγαλύτερα κουμπιά σε κινητό, Dodge (−5 LP), LP session με χρώμα.

## Layout (dashboard)
Η σελίδα πιάνει όλη την οθόνη και είναι στημένη για «με μια ματιά»:
- **Top bar:** account, Solo/Duo ↔ Flex, Import και ⚙ Ρυθμίσεις.
- **Hero:** rank → στόχος με progress, **wins για τον στόχο** στο WR της σεζόν (και στο 50% / 55%), LP ανά win/loss, πιθανότητα σε N games, MMR vs rank.
- **Grid:** Session (+Win/+Loss, LP session, sparkline, streak) · Champions & lanes · Τελευταία games (W/L strip με LP).
- **Κλειστά by default:** προσομοίωση, πίνακας wins ανά winrate, ιστορικό sessions, σεζόν & MMR, roster.
- **Ρυθμίσεις (drawer):** τωρινό rank, στόχος, LP ανά game, shield, σεζόν/MMR, export/import, διαγραφή account. Κλικ στον στόχο στο hero τον ανοίγει κατευθείαν.

Συντομεύσεις: **Ctrl+V οπουδήποτε** με το source του leagueofgraphs = import, `W` / `L` = +Win / +Loss, `U` = Undo, `I` = Import, `S` = Ρυθμίσεις.

Απόδοση: χωρίς frameworks/βιβλιοθήκες, το Monte Carlo τρέχει εκτός του click και μόνο όταν αλλάξουν οι παράμετροι, τα γραφήματα του ιστορικού ζωγραφίζονται μόνο όταν είναι ανοιχτά, οι εικόνες champions φορτώνουν lazy.

## Summoners (πολλά accounts: δικά σου, smurfs, φίλων)
Κάθε paste (σελίδα προφίλ ή Champions) δημιουργεί ή ενημερώνει έναν summoner (όνομα#tag + region). Ο καθένας κρατά τα δικά του: προφίλ, champion pool, rank, στόχο, LP ανά game, sessions και ιστορικό, ξεχωριστά για Solo/Duo και Flex.
- **Summoners** (κουμπί στο top bar ή `A`): πίνακας με όλους για σύγκριση: rank, W/L, WR, LP/game, wins για τον στόχο τους, top champion, KDA/CS, πότε ενημερώθηκαν. Ταξινομείται με κλικ και έχει Solo/Duo ↔ Flex.
- **Ομάδες:** Εγώ / Smurf / Φίλοι. Το dropdown του top bar τους δείχνει ομαδοποιημένους. Ο πρώτος summoner μπαίνει «Εγώ», οι επόμενοι «Φίλοι» και το αλλάζεις από τον πίνακα.
- **Άνοιγμα / Ανανέωση / Διαγραφή** ανά summoner. Το «Ανανέωση» ανοίγει το import για αυτόν.
- **Αποθήκευση:** όλα μένουν τοπικά στο `localStorage` του browser (~5 MB, φαίνεται πόσο έχει γεμίσει). Το site ζητά από τον browser «μόνιμη αποθήκευση» ώστε να μη σβήνει τα δεδομένα όταν θέλει χώρο. Αν γεμίσει, βγαίνει μήνυμα αντί για σιωπηλή απώλεια.
- **Backup όλων / Επαναφορά:** ένα αρχείο JSON με όλους τους summoners και τα stats τους, για άλλη συσκευή ή για σιγουριά. Η επαναφορά δέχεται και τα παλιά exports ενός account.

## Σύγκριση summoners
Η κεντρική σελίδα δείχνει πάντα τον summoner που έχεις επιλέξει στο dropdown. Η **Σύγκριση** (κουμπί στο top bar, στα Summoners ή `C`) βάζει 2 ή περισσότερους summoners δίπλα-δίπλα, για Solo/Duo ή Flex, σε ~50 πεδία, και τονίζει το καλύτερο ανά γραμμή:
- **Ranked:** rank, games, W/L, WR, LP ανά win/loss, LP ανά game, εκτίμηση MMR vs rank, στόχος, LP/wins/games για τον στόχο.
- **Απόδοση σεζόν:** KDA, kills/deaths/assists ανά game, CS/min, Gold/min, pentakills.
- **Πρόσφατη φόρμα:** τελευταία games, WR, streak, LP, KDA, CS/min, kill participation, διάρκεια.
- **Champion pool:** πλήθος champions, πόσο συγκεντρωμένο είναι το pool, πιο παιγμένος, καλύτερος/χειρότερος (adj WR), LP/game με τον καλύτερο, WR σε champions με <5 games, mastery, καλύτερο rank σε champion.
- **Ρόλοι** και **sessions** του site.
- **Κοινοί champions:** όσοι παίζονται από 2+ summoners, με games, WR και KDA του καθενός.

Η επιλογή summoners και queue θυμάται. Αν πατήσεις το όνομα στην κορυφή μιας στήλης, ανοίγει η κεντρική σελίδα εκείνου του summoner.

## Champion pool (paste της σελίδας Champions)
Στο leagueofgraphs άνοιξε το tab **Champions** του προφίλ σου, Ctrl+U → Ctrl+A → Ctrl+C και Ctrl+V στη σελίδα (ή στο Import). Το site καταλαβαίνει μόνο του αν είναι η σελίδα προφίλ ή η σελίδα champions, και τα δύο αποθηκεύονται στο ίδιο account.

Ο parser (`parseChampions` στο `parser.js`) διαβάζει ανά queue: games, winrate, μέσο K/D/A, CS/min, Gold/min, pentakills, rank στον champion (παγκόσμιο και region) και mastery. Η κάρτα «Champion pool» δείχνει για το τρέχον queue:
- **Συμπεράσματα:** καλύτερος champion για climb (LP/game και games για τον στόχο αν παίζεις μόνο αυτόν), ποιοι σε κρατάνε πίσω (και πόσα LP κόστισαν στη σεζόν), WR των champions με λιγότερα από 5 games, πόσο συγκεντρωμένο είναι το pool, ποιοι αξίζουν περισσότερα games.
- **Πίνακας** που ταξινομείται, με «Adj WR». Τα λίγα games τραβιούνται προς τον μέσο όρο σου (βάρος 15 games), ώστε ένα 3-0 να μη μετράει σαν 100%. Ο πίνακας έχει επίσης LP/game και games για στόχο με τα τωρινά LP ανά win/loss, και KDA/CS/Gold σε σχέση με τον μέσο όρο σου.

**Για στόχο ανά champion / lane:** στα «Champions & lanes» και στο «Champion pool» κάθε champion (και κάθε lane) δείχνει πόσα games και wins χρειάζεσαι για τον στόχο αν παίζεις μόνο αυτόν, με το WR του (διορθωμένο για λίγα games) και τα τωρινά LP ανά win/loss. Τα νούμερα ενημερώνονται αμέσως όταν αλλάζεις στόχο, LP ή rank (και με κάθε +Win/+Loss).

**Score για climb (όχι σκέτο WR):** η κατάταξη «καλύτερος για climb» (pool, coach, Champions & lanes, σύγκριση) γίνεται με το **score = σίγουρο WR + δυναμικό soloQ**:
- **Σίγουρο WR:** το αναμενόμενο WR «τραβιέται» προς τον μέσο όρο σου όταν τα games είναι λίγα, και μετά παίρνουμε το κάτω όριο (≈84%). Έτσι 70% σε 17 games μετράει λιγότερο από 56% σε 400 games. Η «Σιγουριά» (χαλαρή / κανονική / αυστηρή) ρυθμίζει πόσο τιμωρούνται τα λίγα games.
- **Δυναμικό soloQ:** κάθε champion έχει αρχέτυπο (`traits.js`): Splitpush, Hypercarry, Assassin, AoE teamfight, Skirmisher, Juggernaut, Mage, Catch, Marksman, Engage, Poke, Enchanter, Warden. Το καθένα έχει βαθμό 1-5 για το πόσο κουβαλάει σε ασυντόνιστο soloQ, και κάθε βαθμός πάνω/κάτω από το 3 μετράει ±1% WR. Είναι εκτίμηση και όχι data: το βάρος ρυθμίζεται (0 = μόνο τα δικά σου στατιστικά) και το αρχέτυπο οποιουδήποτε champion αλλάζει από τη λίστα στον πίνακα (κρατιέται για όλους τους summoners).
- **KDA ανά champion:** το K/D/A κάθε champion (από το paste) συγκρίνεται με τον δικό σου μέσο όρο σε champions του ίδιου ρόλου (carries με carries, supports με supports, ώστε η Sona να μη «χάνει» στα kills). Στον πίνακα φαίνονται τα θετικά και τα αρνητικά (+K πολλά kills, +A πολλά assists, +D λίγα deaths / −K, −A, −D) και η επίδραση στο score. Καλύτερο KDA ratio και λιγότερα deaths ανεβάζουν το score έως ±2%, και η επίδραση μεγαλώνει με τα games. Το βάρος ρυθμίζεται (0 / κανονικό / μεγάλο). Στα συμπεράσματα βγαίνει και ποιος champion έχει το καλύτερο και ποιος το χειρότερο KDA για τον ρόλο του. Τα στιγμιότυπα κρατούν πλέον και το K/D/A ανά champion.
- Score = σίγουρο WR + δυναμικό + KDA. Τα «games για στόχο» βγαίνουν από το ίδιο score, ώστε η κατάταξη και η εκτίμηση να συμφωνούν.

## LP ανά win / loss: import και με το χέρι
Τα +X / −Y στο hero είναι πεδία (κλικ και γράφεις), χωριστά για Solo/Duo και Flex. Δουλεύουν μαζί με το import:
- **Το import ενημερώνει** όποια πλευρά (win / loss) βρει στα πρόσφατα games.
- **Ό,τι γράφεις με το χέρι μετράει** μέχρι το επόμενο import που θα φέρει τιμή για εκείνη την πλευρά. Αν το import δεν βρει LP (π.χ. Flex που δεν έχεις παίξει πρόσφατα), μένει η δική σου τιμή.
- Κάτω από τα LP φαίνεται η πηγή ανά πλευρά, π.χ. «win: import (2) · loss: χειροκίνητο». Όταν λείπει τιμή γράφει «γράψε το».
- **Κλείδωμα** (προαιρετικό): κρατάει τις τιμές σου και κανένα import δεν τις αλλάζει, μέχρι «ξεκλείδωμα». Το **«↺ από import»** επαναφέρει τις τιμές του import.

## Πρόοδος, coach, PWA
- **Πρόοδος (από τα imports):** κάθε paste κρατά ένα στιγμιότυπο (rank, W/L, champions) ανά summoner. Η κάρτα «Πρόοδος» δείχνει γράφημα rank στον χρόνο με τη γραμμή του στόχου, LP από την αρχή και πίνακα με τις αλλαγές ανά paste. Μετά από κάθε import βγαίνει diff, π.χ. «Από χθες: Solo/Duo 4W 1L, +54 LP · Lissandra 3-1».
- **Hero:** επιλογή WR για τον υπολογισμό (σεζόν / πρόσφατα / 50% / 55%), ώρες παιχνιδιού για τον στόχο (από τη μέση διάρκεια game), «≥X wins στα επόμενα 20», ένδειξη demotion shield και τάση LP από τα πρόσφατα games.
- **Coach:** μία γραμμή κάτω από το hero με το τι να παίξεις (καλύτεροι για climb), τι να αποφύγεις, WR στα blind picks, πρόσφατη φόρμα και «Διάλειμμα» μετά από N losses.
- **Streak** από τα πρόσφατα games του import όταν το session είναι άδειο.
- **PWA:** εγκατάσταση σαν εφαρμογή (Chrome/Edge: εικονίδιο εγκατάστασης στη γραμμή διευθύνσεων, κινητό: «Προσθήκη στην αρχική οθόνη»), άνοιγμα και offline. Ο service worker (`sw.js`) είναι network-first, οπότε κάθε αλλαγή στο GitHub Pages φαίνεται αμέσως.
- **Αυτόματο backup σε αρχείο** (Summoners → Αυτόματο backup, Chrome/Edge): διαλέγεις μία φορά αρχείο και γράφεται εκεί όλο το backup μετά από κάθε import.

## Roadmap
✅ = έγινε · ⬜ = μένει

### Γρήγορα stats
- ✅ Wins για τον στόχο στο hero, με επιλογή WR (σεζόν / πρόσφατα / 50% / 55%)
- ✅ Ώρες παιχνιδιού για τον στόχο και «≥X wins στα επόμενα 20»
- ✅ Badge για demotion shield
- ⬜ Demotion shields και στον πίνακα «Wins ανά winrate» (στην πιθανότητα και στο +Win/+Loss ήδη μετράνε)
- ⬜ Custom WR στο hero (π.χ. 53%) και «τι αν κάνω X/Y» δίπλα στον στόχο

### Import / δεδομένα
- ✅ LP ανά win/loss από τα πρόσφατα games του import
- ✅ Ιστορικό από τα imports (στιγμιότυπα, γράφημα rank, diff από το προηγούμενο paste)
- ✅ Champion pool από τη σελίδα Champions
- ⬜ Τα πρόσφατα games του import να μπαίνουν και στο session (sparkline, MMR εύρος) με αναγνώριση διπλών, ώστε να μη χρειάζεται +Win/+Loss
- ⬜ Μεταβλητά LP: η προσομοίωση να χρησιμοποιεί την τάση του gain/loss αντί για σταθερό +X/−Y (η τάση ήδη φαίνεται στο hero)
- ⬜ Champion ανά game στο +Win/+Loss (από το roster) και KDA ανά champion
- ⬜ Matchups: paste της σελίδας ενός champion → WR ανά αντίπαλο, «μην τον διαλέξεις απέναντι σε…»
- ⬜ Duo: WR όταν παίζεις με συγκεκριμένους φίλους, αν το δείχνει η σελίδα
- ⬜ Winrate ανά ώρα/μέρα, αν ο parser βγάλει timestamps από τα matches
- ⬜ (Μεγάλο) Fetch με όνομα#tag μέσω Riot API και δικού proxy (Cloudflare Worker / Azure Function) με το key κρυφό. Το branch `feature/fetch-lab` έχει το πειραματικό lab και έτοιμο `proxy/worker.js`

### Ανάλυση
- ✅ Καλύτεροι / χειρότεροι champions, adj WR, games για στόχο ανά champion και lane
- ✅ Coach γραμμή (παίξε / απόφυγε / blind picks / φόρμα / διάλειμμα)
- ✅ Σύγκριση summoners (~50 πεδία) και κοινοί champions
- ⬜ Tilt: WR μετά από 2+ losses στη σειρά (χρειάζεται μακρύτερο ιστορικό games)
- ✅ Score για climb: σίγουρο WR (λίγα games = πιο συντηρητικό) + δυναμικό soloQ ανά αρχέτυπο champion
- ⬜ Πρόταση pick ανά lane (χρειάζεται ρόλο ανά champion από τη σελίδα Champions ανά lane)
- ✅ KDA ανά champion στο score, με θετικά/αρνητικά σε σχέση με τον ρόλο
- ⬜ Πορεία του KDA ανά champion στον χρόνο (τα στιγμιότυπα ήδη το κρατούν)
- ⬜ Δεύτερο αρχέτυπο ανά champion και επιμέρους χαρακτηριστικά (scaling, early game, waveclear) για πιο λεπτό δυναμικό
- ⬜ Δυναμικό ανάλογα με το elo (π.χ. οι splitpushers μετράνε περισσότερο σε χαμηλά elo, ο συντονισμός σε υψηλά)

### Ποιότητα / UX
- ✅ Full-screen dashboard, ήσυχο σκούρο design, shortcuts, Ctrl+V import
- ✅ Πολλοί summoners με ομάδες, backup όλων, μόνιμη αποθήκευση, αυτόματο backup σε αρχείο
- ✅ PWA (εγκατάσταση, offline)
- ⬜ Επιλογή γλώσσας EL/EN
- ⬜ Διαχωρισμός Master / Grandmaster / Challenger. Τα όρια GM/Challenger είναι ανά region και αλλάζουν καθημερινά, οπότε θέλει χειροκίνητο πεδίο ή import από τη σελίδα ladder
- ⬜ Σπάσιμο του `app.js` σε ES modules (`ui/`, `storage.js`, `calc.js`), χωρίς build. Οι υπολογισμοί rank βρίσκονται ήδη στο `rank.js`
- ⬜ UI tests με Playwright (import → hero → pool → σύγκριση) στο `npm test`
- ⬜ Ενημέρωση μόνο των κομματιών που αλλάζουν στο `render()` αντί για όλη τη σελίδα

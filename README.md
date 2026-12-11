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

## Τι μένει
### Γρήγορα stats
- Χρόνος για τον στόχο: games × μέση διάρκεια game (από το import) → «~6 ώρες για Diamond».
- «Χρειάζεσαι ≥ X W στα επόμενα 20» ως εναλλακτική διατύπωση στο hero.
- Badge για το demotion shield («προστατευμένος για 4 games») και demotion shields στον πίνακα «Wins ανά winrate».
- Επιλογή WR για το hero (σεζόν / τελευταία 20 / custom) με ένα κλικ.

### Import / δεδομένα
- Το import να γεμίζει και το ιστορικό games (W/L + LP) ώστε sparkline, streaks και MMR εύρος να δουλεύουν από την πρώτη στιγμή.
- Μεταβλητά LP: τάση του gain/loss από τα πρόσφατα games (ανεβαίνει/πέφτει) και χρήση της στην προσομοίωση αντί για σταθερό gain/loss.
- Diff μεταξύ δύο imports: «από το προηγούμενο paste: +3W 1L, +38 LP».
- Champion ανά game στο +Win/+Loss (από το roster) και KDA ανά champion.

### Ανάλυση
- Πρόταση pick στο hero: καλύτερο champion ανά lane με αρκετά games.
- Winrate ανά ώρα/μέρα, αν ο parser βγάλει timestamps από τα matches.
- Tilt: WR μετά από 2+ losses στη σειρά, για να φαίνεται πότε αξίζει διάλειμμα.

### Ποιότητα / UX
- PWA (manifest + service worker) για άνοιγμα σαν app και offline.
- Επιλογή γλώσσας EL/EN, διαχωρισμός Master/Grandmaster/Challenger με πραγματικά όρια.
- Σπάσιμο του `app.js` σε ES modules (`ui/`, `storage.js`, `calc.js`), χωρίς build. Οι υπολογισμοί rank βρίσκονται ήδη στο `rank.js`.
- Ενημέρωση μόνο των κομματιών που αλλάζουν στο `render()` αντί για όλη τη σελίδα.

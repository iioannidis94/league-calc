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

## Test lab (πειραματικό): fetch με όνομα#tag
Στο κάτω μέρος της σελίδας. Γράφεις `Όνομα#TAG` (ή link από leagueofgraphs / mobalytics) και δοκιμάζει να κατεβάσει το προφίλ:
- **Απευθείας:** συνήθως αποτυγχάνει, γιατί ο browser μπλοκάρει requests σε άλλα sites (CORS).
- **Δημόσιοι proxies** (allorigins, corsproxy): δωρεάν αλλά αναξιόπιστοι, συχνά πέφτουν σε Cloudflare.
- **Δικός σου proxy:** το `proxy/worker.js` είναι έτοιμο Cloudflare Worker (δωρεάν) που επιτρέπει μόνο leagueofgraphs / mobalytics και μόνο από το site σου. Οδηγίες στην αρχή του αρχείου.

Για leagueofgraphs τρέχει τον ίδιο parser με το paste και δείχνει τι βρήκε, με κουμπί «Εφαρμογή στο κεντρικό site». Για mobalytics ψάχνει JSON μέσα στη σελίδα (π.χ. `__NEXT_DATA__`) και δείχνει πόσα πεδία υπάρχουν (kills, cs, gold, damage, vision, items…) και τη δομή τους. Το «Κατέβασμα HTML» δίνει το αρχείο για να γραφτεί parser.

Αν το fetch δουλέψει σταθερά, το επόμενο βήμα είναι πεδίο Όνομα#TAG στο top bar αντί για paste. Για πλήρη data ανά game (timeline, items, gold), η σταθερή λύση είναι το επίσημο Riot API μέσα από τον ίδιο proxy, με το key κρυμμένο εκεί.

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

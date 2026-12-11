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
- **Ποιότητα:** `rank.js` με τις καθαρές συναρτήσεις (rank/LP, κανόνες πτώσης, shield), unit tests στο `tests/` (`npm install` μία φορά για το jsdom, μετά `node --test tests/`· το `tests/parser.test.js` τρέχει τον parser πάνω στο `tests/profile.html`), προειδοποίηση όταν ο στόχος είναι ≤ τωρινό rank.
- **MMR εύρος:** «από έως» LP διαφοράς MMR − rank, και γράφημα LP ανά game στο τρέχον session.
- **Import από leagueofgraphs (μία σελίδα, `index.html`):** στην κορυφή της κεντρικής σελίδας, Ctrl+U στο προφίλ σου στο leagueofgraphs, αντιγραφή όλου του source και επικόλληση στο πλαίσιο (μόνο paste, χωρίς fetch/proxies). Ενημερώνει αυτόματα rank/LP και W/L και στα δύο queues (Solo/Duo + Flex) ταυτόχρονα, καθώς και την ανάλυση champions/lanes· τα πεδία παραμένουν πάντα επεξεργάσιμα με το χέρι. Ο parser (`parser.js`, `parseProfile`) διαβάζει: rank/LP και W/L ανά queue, ανά queue (Solo, Flex κ.λπ.) games/win rate/μέσο KDA, champions (games, W/L, win rate, KDA), ρόλους, τα τελευταία matches (αποτέλεσμα, KDA, CS, CS/min, KP, LP) και μέσο CS/min. Οι selectors είναι τεκμηριωμένοι στην αρχή του `parser.js`.
- **Πολλά accounts:** κάθε paste αποθηκεύεται ως ξεχωριστό account (όνομα#tag + region) στο `localStorage`, με dropdown εναλλαγής και διαγραφή. Το calc και η ανάλυση δουλεύουν ανά account.
- **Ανάλυση:** καλύτερα/χειρότερα picks (≥10 games), πίνακας champions (ταξινομείται με κλικ στην επικεφαλίδα) με πράσινο/κόκκινο ανά win rate, lanes ανά games/winrate, πρόσφατα games — όλα σε μία κάρτα στην κεντρική σελίδα για γρήγορο overview.
- **UX:** μεγαλύτερα κουμπιά σε κινητό, Dodge (−5 LP), LP session με χρώμα.

## Τι μένει
- Μεταβλητά LP ανά game (το gain να αλλάζει καθώς το MMR πλησιάζει το rank). Η προσομοίωση χρησιμοποιεί σταθερό gain/loss.
- Demotion shields στον πίνακα «Wins ανά winrate» (στην πιθανότητα και στο +Win/+Loss ήδη λαμβάνονται υπόψη).
- Πεδίο champion ανά game και πίνακας KDA (το roster μετράει μόνο W/L).
- Επιλογή γλώσσας EL/EN, διαχωρισμός Master/Grandmaster/Challenger με πραγματικά όρια, πολλά προφίλ.
- Πλήρες σπάσιμο του `app.js` σε modules (UI / storage). Οι υπολογισμοί rank βρίσκονται ήδη στο `rank.js`.

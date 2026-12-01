# LoL Rank Calculator

Στατικό site (HTML/CSS/JS, χωρίς backend). Όλα τα δεδομένα μπαίνουν χειροκίνητα και αποθηκεύονται στο `localStorage`.

## Τι κάνει σήμερα
- Τωρινό rank → στόχος, LP που απομένουν.
- Wins/losses που χρειάζονται ανά winrate, με βάση τα LP ανά win/loss που βάζεις.
- Κουμπιά +Win / +Loss / Undo με progress bar.
- Wins/losses σεζόν, winrate και πρόχειρη εκτίμηση MMR.
- Επιλογή queue (Solo/Duo ή Flex): κάθε queue έχει ξεχωριστό rank, στόχο, LP, W/L, ιστορικό και roster.

## Roster champions
Έως 3 picks ανά lane (Top/Jungle/Mid/ADC/Support), με εικόνα και W/L + winrate ανά champion (+1 Win / +1 Loss / Undo). Για παλιά games βάζεις συνολικά Games και Winrate % και τα wins/losses υπολογίζονται μόνα τους (δεν αλλάζουν το rank, και το Undo ξεκινά από την αρχή μετά από χειροκίνητη αλλαγή).
Το checkbox «ενημερώνει και το rank» περνάει το win/loss και στον υπολογιστή (το Undo του champion δεν αναιρεί το rank).

Η λίστα και οι εικόνες φορτώνουν αυτόματα από το Data Dragon της Riot (δεν θέλει key), οπότε χρειάζεται internet. Αν θες να τα έχεις τοπικά στο repo, κατέβασέ τα μία φορά (έχουν προτεραιότητα όταν υπάρχουν):

```
node scripts/fetch-champions.mjs
```

Δημιουργεί `champions/champions.json` και `champions/img/<Champion>.png`. Κάνε commit τον φάκελο `champions/`. Το site χρειάζεται server (GitHub Pages ή π.χ. `npx serve`), όχι άνοιγμα του αρχείου με διπλό κλικ.

## Πλάνο βελτίωσης

### 1. Πιο ακριβής εκτίμηση MMR
- Να καταγράφεται το πραγματικό LP που έπαιρνες/έχανες σε κάθε game (στο history), και το LP/Win και LP/Loss να υπολογίζονται από τον μέσο όρο των τελευταίων ~10 games αντί να μπαίνουν με το χέρι.
- Να γίνει ρυθμιζόμενος ο συντελεστής (τώρα 20 LP ανά 1 LP διαφοράς) και τα ~25 MMR ανά win, ώστε να βαθμονομούνται με δικά σου δεδομένα.
- Να δείχνει εύρος (π.χ. «−60 έως −20») και όχι μία τιμή, γιατί είναι εκτίμηση.

### 2. Καλύτερος υπολογισμός προόδου
- Promo series (BO3/BO5) και demotion shields.
- Μεταβλητά LP ανά game: το gain να αλλάζει καθώς το MMR πλησιάζει το rank, αντί για σταθερή τιμή.
- Προσομοίωση «αν κερδίσω Χ από τα επόμενα Υ games» και πιθανότητα να φτάσεις τον στόχο σε Ν games (binomial/Monte Carlo).
- Στόχος με ημερομηνία: πόσα games/μέρα χρειάζονται.

### 3. Ιστορικό και στατιστικά (όλα χειροκίνητα)
- Αποθήκευση session history με ημερομηνία και γράφημα LP στον χρόνο.
- Προαιρετικό πεδίο champion ανά game και πίνακας winrate/KDA ανά champion από τα δικά σου entries.
- Export/import σε JSON ώστε να μην χάνονται τα δεδομένα αν καθαρίσει ο browser.
- Streaks (win/loss) και προειδοποίηση tilt μετά από Ν losses.

### 4. UX
- Λειτουργία για κινητό (μεγάλα κουμπιά +Win/+Loss).
- Επιλογή γλώσσας (EL/EN).
- Διαχωρισμός Master/Grandmaster/Challenger με τα πραγματικά όρια LP.
- Πολλά προφίλ/accounts.

### 5. Ποιότητα κώδικα
- Σπάσιμο του `app.js` σε modules (υπολογισμοί / UI / storage).
- Unit tests για τις συναρτήσεις `fromTotal`, `toTotal` και τους υπολογισμούς games.
- Έλεγχος εισόδων (π.χ. στόχος χαμηλότερα από το τωρινό).

## Σειρά προτεραιότητας
1. Καταγραφή LP ανά game + αυτόματος μέσος όρος LP/Win και LP/Loss.
2. Export/import JSON.
3. Γράφημα LP στον χρόνο.
4. Προσομοίωση πιθανότητας να φτάσεις τον στόχο.
5. Promo series.

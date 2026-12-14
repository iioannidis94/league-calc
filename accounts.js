// Κοινά accounts για το import (Ctrl+U paste) και το calc, και τα δύο μέσα στο index.html. Αποθηκεύονται στο localStorage.
// Κάθε account: { id, label, group, profile (σελίδα προφίλ), champs (σελίδα champions) } και δικό του calc state (lolCalcState:<id>).
const ACC_KEY = "lolSummonerAccounts";
const GROUPS = { me: "Εγώ", smurf: "Smurf", friend: "Φίλοι" };
const DB = { active: "manual", accounts: {} };
try { Object.assign(DB, JSON.parse(localStorage.getItem(ACC_KEY)) || {}); } catch {}
if (!DB.accounts.manual) DB.accounts.manual = { id: "manual", label: "Χειροκίνητο", profile: null };
if (!DB.accounts[DB.active]) DB.active = "manual";
const acc = () => DB.accounts[DB.active];

// Αποθήκευση με έλεγχο: αν γεμίσει ο χώρος του browser δεν χάνεται τίποτα σιωπηλά
function storeSet(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (e) {
    if (typeof onStorageError === "function") onStorageError(e);
    return false;
  }
}
const saveAccounts = () => storeSet(ACC_KEY, JSON.stringify(DB));
// Το calc κάθε account έχει δικό του state· το "manual" κρατά το παλιό κλειδί
const calcKeyOf = id => (id === "manual" ? "lolCalcState" : `lolCalcState:${id}`);
const calcKey = () => calcKeyOf(DB.active);
const QMAP = { solo: "soloqueue", flex: "flex" };
const queueData = q => acc().profile?.queues?.[QMAP[q]] || null;
const realAccounts = () => Object.values(DB.accounts).filter(a => a.id !== "manual");

// Νέο account: το πρώτο είναι «Εγώ», τα επόμενα «Φίλοι» (αλλάζει από το Summoners)
function newAccount(id, label) {
  return { id, label, group: realAccounts().length ? "friend" : "me", profile: null, added: Date.now() };
}
// Μόνιμο ιστορικό games ανά account: κάθε import προσθέτει τα νέα games (με βάση το id, χωρίς διπλά)
const GAMES_MAX = 1500;
function mergeGames(account, matches) {
  const log = account.games || [], seen = new Set(log.map(g => g.id));
  let added = 0;
  for (const m of matches || []) {
    if (!m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    log.push({ id: m.id, ts: m.ts, champion: m.champion, result: m.result, queue: m.queue, lp: m.lp, kda: m.kda, kdaRatio: m.kdaRatio, cs: m.cs, csMin: m.csMin, kp: m.kp, seconds: m.seconds });
    added++;
  }
  // Νεότερο πρώτο. Games χωρίς ώρα μένουν στη σειρά που ήρθαν
  log.sort((x, y) => (y.ts || 0) - (x.ts || 0));
  if (log.length > GAMES_MAX) log.length = GAMES_MAX;
  account.games = log;
  return added;
}
function upsertAccount(p) {
  if (!p.name) throw new Error("δεν βρέθηκε όνομα summoner· επικόλλησε το source της σελίδας προφίλ");
  const id = `${p.name}#${p.tag}@${p.region}`.toLowerCase();
  const label = `${p.name}#${p.tag}` + (p.region ? ` (${p.region.toUpperCase()})` : "");
  DB.accounts[id] = { ...(DB.accounts[id] || newAccount(id, label)), id, label, profile: { queues: p.queues, matches: p.matches, csMin: p.csMin, ranked: p.ranked, lp: p.lp, playedWith: p.playedWith || {}, stamp: Date.now() } };
  DB.accounts[id].lastAdded = mergeGames(DB.accounts[id], p.matches);
  DB.active = id;
  saveAccounts();
}

function fillAccountSelect(sel, onSwitch) {
  sel.innerHTML = "";
  for (const [g, name] of Object.entries(GROUPS)) {
    const list = realAccounts().filter(a => (a.group || "me") === g).sort((a, b) => a.label.localeCompare(b.label));
    if (!list.length) continue;
    const og = document.createElement("optgroup");
    og.label = name;
    list.forEach(a => og.appendChild(new Option(a.label, a.id)));
    sel.appendChild(og);
  }
  sel.add(new Option(DB.accounts.manual.label, "manual"));
  sel.value = DB.active;
  sel.onchange = () => { DB.active = sel.value; saveAccounts(); onSwitch(); };
}

// ---- Backup όλων: accounts + calc state κάθε account (+ ρυθμίσεις lab αν υπάρχουν) ----
const BACKUP_KEYS = k => k === ACC_KEY || k === "lolCalcState" || k.startsWith("lolCalcState:");
function buildBackup() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (BACKUP_KEYS(k)) data[k] = localStorage.getItem(k);
  }
  return { app: "league-calc", v: 1, date: new Date().toISOString(), data };
}
function restoreBackup(b) {
  if (b?.app !== "league-calc" || typeof b.data !== "object") throw new Error("δεν είναι backup του league-calc");
  for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (BACKUP_KEYS(k)) localStorage.removeItem(k); }
  for (const [k, v] of Object.entries(b.data)) if (BACKUP_KEYS(k) && typeof v === "string") localStorage.setItem(k, v);
}
// Μέγεθος που πιάνουν τα δεδομένα (το όριο του localStorage είναι ~5 MB)
function storageUsedKB() {
  let n = 0;
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || "").length; }
  return Math.round(n * 2 / 1024);
}

// Κοινά accounts για το import (Ctrl+U paste) και το calc, και τα δύο μέσα στο index.html. Αποθηκεύονται στο localStorage.
const ACC_KEY = "lolSummonerAccounts";
const DB = { active: "manual", accounts: {} };
try { Object.assign(DB, JSON.parse(localStorage.getItem(ACC_KEY)) || {}); } catch {}
if (!DB.accounts.manual) DB.accounts.manual = { id: "manual", label: "Χειροκίνητο", profile: null };
if (!DB.accounts[DB.active]) DB.active = "manual";
const acc = () => DB.accounts[DB.active];
const saveAccounts = () => localStorage.setItem(ACC_KEY, JSON.stringify(DB));
// Το calc κάθε account έχει δικό του state· το "manual" κρατά το παλιό κλειδί
const calcKey = () => (DB.active === "manual" ? "lolCalcState" : `lolCalcState:${DB.active}`);
const QMAP = { solo: "soloqueue", flex: "flex" };
const queueData = q => acc().profile?.queues?.[QMAP[q]] || null;

function upsertAccount(p) {
  if (!p.name) throw new Error("δεν βρέθηκε όνομα summoner· επικόλλησε το source της σελίδας προφίλ");
  const id = `${p.name}#${p.tag}@${p.region}`.toLowerCase();
  const label = `${p.name}#${p.tag}` + (p.region ? ` (${p.region.toUpperCase()})` : "");
  DB.accounts[id] = { ...DB.accounts[id], id, label, profile: { queues: p.queues, matches: p.matches, csMin: p.csMin, ranked: p.ranked, lp: p.lp, stamp: Date.now() } };
  DB.active = id;
  saveAccounts();
}

function fillAccountSelect(sel, onSwitch) {
  sel.innerHTML = "";
  Object.values(DB.accounts).forEach(a => sel.add(new Option(a.label, a.id)));
  sel.value = DB.active;
  sel.onchange = () => { DB.active = sel.value; saveAccounts(); onSwitch(); };
}

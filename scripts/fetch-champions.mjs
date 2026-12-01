// Κατεβάζει τη λίστα και τα εικονίδια των champions από το Data Dragon (δεν θέλει API key).
// Χρήση: node scripts/fetch-champions.mjs   (Node 18+)
import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://ddragon.leagueoflegends.com";
const OUT = new URL("../champions/", import.meta.url);

const [version] = await (await fetch(`${BASE}/api/versions.json`)).json();
const data = (await (await fetch(`${BASE}/cdn/${version}/data/en_US/champion.json`)).json()).data;
const list = Object.values(data).map(c => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));

await mkdir(new URL("img/", OUT), { recursive: true });
let n = 0;
for (const c of list) {
  const r = await fetch(`${BASE}/cdn/${version}/img/champion/${c.id}.png`);
  if (!r.ok) { console.warn("skip", c.id, r.status); continue; }
  await writeFile(new URL(`img/${c.id}.png`, OUT), Buffer.from(await r.arrayBuffer()));
  process.stdout.write(`\r${++n}/${list.length}`);
}
await writeFile(new URL("champions.json", OUT), JSON.stringify(list, null, 1));
console.log(`\nΤέλος: ${n} champions (patch ${version})`);

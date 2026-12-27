// Erneuert data/schedule.js: Fahrplan plus Events ohne festen Raum.
// Aufruf: node update-schedule.mjs
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const BASE = 'https://api.events.ccc.de/congress/2026/';
const FILE = new URL('./data/schedule.js', import.meta.url);
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');

// iCal genauso lesen wie die App: parseIcal steht nur dort
const from = app.indexOf('  function parseIcal('), to = app.indexOf('  // Fahrplan vom CCC-Server. null');
if (from < 0 || to < from) throw new Error('parseIcal nicht in app.js gefunden');
const parseIcal = new Function(app.slice(from, to) + '; return parseIcal;')();

const get = async (path) => {
  const res = await fetch(BASE + path, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
};
const raw = JSON.parse(await get('schedule.json'));
const known = new Set(raw.schedule.conference.days.flatMap((d) => Object.values(d.rooms).flat().map((e) => e.guid)));
const all = parseIcal(await get('ical/events/'));
if (!known.size || !all.length) throw new Error('Antwort ohne Events, Datei bleibt unverändert');
const events = all.filter((e) => !known.has(e.guid));

const tmp = new URL('./data/schedule.js.tmp', import.meta.url);
writeFileSync(tmp, `window.FAHRPLAN_FALLBACK = ${JSON.stringify(raw)};\nwindow.FAHRPLAN_FALLBACK_EXTRA = ${JSON.stringify({ at: Date.now(), events })};\n`);
renameSync(tmp, FILE);
console.log(`${known.size} Events, ${events.length} ohne festen Raum (${raw.schedule.version.slice(-32)})`);

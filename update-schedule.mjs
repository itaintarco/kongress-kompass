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

// Gestrichene Events: Name, Zeit und Raum bleiben in der Datei, damit „Mein Fahrplan“ sagen
// kann, welcher gemerkte Talk weggefallen ist. Taucht eines wieder auf, fällt es hier heraus.
const flat = (sched, extra) => [
  ...sched.schedule.conference.days.flatMap((d) => Object.entries(d.rooms).flatMap(([r, l]) => l.map((e) => {
    const s = Date.parse(e.date), [h, m] = String(e.duration || '0:0').split(':').map(Number);
    return { h: short(e.guid), c: e.code || String(e.id), i: e.id, t: e.title, s, e: s + ((h || 0) * 60 + (m || 0)) * 60000, r };
  }))),
  ...extra.map((e) => ({ h: short(e.guid), t: e.title, s: e.start, e: e.end, r: e.place })),
];
const short = (guid) => guid.replace(/-/g, '').slice(0, 12).toLowerCase();
const old = {};
new Function('window', readFileSync(FILE, 'utf8'))(old);
const now = new Set(flat(raw, events).map((e) => e.h));
const removed = [...new Map([...(old.FAHRPLAN_REMOVED || []), ...flat(old.FAHRPLAN_FALLBACK, old.FAHRPLAN_FALLBACK_EXTRA.events)].map((e) => [e.h, e])).values()].filter((e) => !now.has(e.h));

const tmp = new URL('./data/schedule.js.tmp', import.meta.url);
writeFileSync(tmp, `window.FAHRPLAN_FALLBACK = ${JSON.stringify(raw)};\nwindow.FAHRPLAN_FALLBACK_EXTRA = ${JSON.stringify({ at: Date.now(), events })};\nwindow.FAHRPLAN_REMOVED = ${JSON.stringify(removed)};\n`);
renameSync(tmp, FILE);
console.log(`${known.size} Events, ${events.length} ohne festen Raum, ${removed.length} gestrichen (${raw.schedule.version.slice(-32)})`);

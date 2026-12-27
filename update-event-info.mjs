// Erneuert data/event-info.js: Assembly, Tags, Sprache und Links für Events ohne festen
// Raum und in den Räumen der Orga. Das steht nur auf den Hub-Seiten, und die darf eine fremde Webseite nicht laden.
// Aufruf: erst node update-schedule.mjs, dann node update-event-info.mjs (rund eine Minute)
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const FILE = new URL('./data/event-info.js', import.meta.url);
const HUB = 'https://events.ccc.de/congress/2026/hub/';
const load = (file) => {
  const window = {};
  try { new Function('window', readFileSync(new URL(file, import.meta.url), 'utf8'))(window); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return window;
};
const copy = load('./data/schedule.js');
const conf = copy.FAHRPLAN_FALLBACK.schedule.conference;
// Räume der Orga teilen sich viele: Wer das Event anbietet, steht auch hier nur im Hub
const shared = new Set(conf.rooms.filter((r) => r.assembly && r.assembly.slug === 'orga').map((r) => r.name));
const inShared = conf.days.flatMap((d) => Object.values(d.rooms).flat()).filter((e) => shared.has(e.room));
const events = [...copy.FAHRPLAN_FALLBACK_EXTRA.events, ...inShared].filter((e) => e.url.startsWith(HUB))
  .map((e) => ({ guid: e.guid, title: e.title, url: e.url.replace('/hub/event/', '/hub/en/event/') }));
const old = (load('./data/event-info.js').EVENT_INFO || { events: {} }).events;
const keyOf = (guid) => guid.replace(/-/g, '').slice(0, 12).toLowerCase();

const LANGS = { German: 'de', English: 'en', French: 'fr', Spanish: 'es', Italian: 'it', Dutch: 'nl', Polish: 'pl', Portuguese: 'pt', Russian: 'ru', Ukrainian: 'uk', Turkish: 'tr', Arabic: 'ar', Persian: 'fa', Czech: 'cs', Greek: 'el', Swedish: 'sv', Danish: 'da', Japanese: 'ja', Chinese: 'zh', 'Swiss German': 'gsw', Indonesian: 'id', Vietnamese: 'vi', Esperanto: 'eo' };
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (html) => html.replace(/<[^>]+>/g, '')
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : NAMED[n] ?? m))
  .replace(/\s+/g, ' ').trim();

const unknown = new Set();
function parse(html) {
  const nav = /<nav aria-label="breadcrumb">([\s\S]*?)<\/nav>/.exec(html);
  const from = html.indexOf('hub-event-when'), to = html.indexOf('class="hub-actions"', from);
  if (!nav || from < 0 || to < 0) throw new Error('Seite hat ein unbekanntes Format');
  const head = html.slice(from, to), out = {};
  const a = /\/assembly\/([^/"]+)\/"[^>]*>([\s\S]*?)<\/a>/.exec(nav[1]);
  if (a) out.a = [a[1], text(a[2])];
  const tags = [...head.matchAll(/href="[^"]*\/tag\/[^"]*"[\s\S]*?<bdi>([\s\S]*?)<\/bdi>/g)].map((m) => text(m[1]).replace(/^#+/, '')).filter(Boolean);
  if (tags.length) out.t = [...new Set(tags)];
  const lang = /bi-translate"[^>]*><\/i>([^<]*)</.exec(head);
  const codes = (lang ? text(lang[1]) : '').split(',').map((s) => s.trim()).filter(Boolean).map((n) => n.replace(/ \(.*\)$/, '')).map((n) => { if (!LANGS[n]) unknown.add(n); return LANGS[n]; }).filter(Boolean);
  if (codes.length) out.l = [...new Set(codes)].join(',');
  // Der Hub leitet über …/dereferrer/…?url=<Ziel>:<Signatur>
  const links = [...head.matchAll(/href="([^"]*\/dereferrer\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => {
    const url = (/[?&]url=(.*)$/.exec(text(m[1])) || [])[1];
    const raw = (url || '').replace(/:[\w-]{43}$/, '');
    // Der Hub schreibt auch das # als %23, damit gingen z. B. matrix.to-Links ins Leere
    return [text(m[2]) || 'Link', (/^https?%3A/i.test(raw) ? decodeURIComponent(raw) : raw).replace('%23', '#')];
  }).filter(([, url]) => /^https?:\/\//.test(url));
  if (links.length) out.u = links;
  return out;
}

const info = {}, failed = [];
const queue = [...events];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function worker() {
  for (let e; (e = queue.shift());) {
    const key = keyOf(e.guid);
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(e.url, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        info[key] = parse(await res.text());
        break;
      } catch (err) {
        if (i < 2) { await pause(2000 * (i + 1)); continue; }
        failed.push(`${e.title}: ${err.message}`);
        if (old[key]) info[key] = old[key];   // lieber der alte Eintrag als keiner
        break;
      }
    }
    await pause(150);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
if (failed.length) console.error(`${failed.length} Seiten nicht gelesen:\n  ${failed.join('\n  ')}`);
if (failed.length > events.length / 2) throw new Error('Zu viele Fehler, Datei bleibt unverändert');
if (unknown.size) console.error('Unbekannte Sprachen:', [...unknown].join(', '));

const lines = Object.keys(info).sort().map((k) => `  '${k}': ${JSON.stringify(info[k])},`);
const tmp = new URL('./data/event-info.js.tmp', import.meta.url);
writeFileSync(tmp, `/* Zusatzinfos für Events ohne festen Raum und in Räumen der Orga, erzeugt von update-event-info.mjs.
 * Raum und Zeit stehen hier absichtlich nicht: Die kommen immer aus dem Fahrplan.
 *
 * Schlüssel: die ersten 12 Zeichen der GUID ohne Bindestriche.
 * a = Assembly [Kürzel, Name], t = Tags, l = Sprachen, u = Links [Titel, Adresse]
 */
window.EVENT_INFO = { at: ${Date.now()}, events: {
${lines.join('\n')}
} };
`);
renameSync(tmp, FILE);
console.log(`${lines.length} von ${events.length} Events, ${new Set(Object.values(info).map((x) => x.a && x.a[0])).size} Assemblies`);

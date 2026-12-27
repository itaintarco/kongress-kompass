// Gruppen-Sync über Nostr (NIP-78, kind 30078, verschlüsselt mit NIP-44).
// Zwei Arten von Schlüsseln:
//  - Gruppenschlüssel (im Einladungslink): verschlüsselt die Inhalte und legt den
//    gemeinsamen d-Tag fest, über den sich die Gruppe findet.
//  - Eigener Schlüssel pro Person: signiert NUR den eigenen Plan. Relays ersetzen
//    ein Event nur durch ein neueres desselben Autors – niemand kann also den Plan
//    eines anderen überschreiben.
// nostr-tools wird erst bei Bedarf geladen, damit die App auch offline läuft.

// ---- Hier einstellen -------------------------------------------------------
export const RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://relay.nostr.band',
];
const KIND = 30078;
const D_PREFIX = 'mein-fahrplan-40c3:';
const CONNECT_MS = 5000;   // Verbindung pro Relay
const QUERY_MS = 6000;     // Antwort pro Relay
const PUBLISH_MS = 8000;   // Bestätigung pro Relay
// ---------------------------------------------------------------------------

let lib = null;
let pool = null;
async function nostr() {
  if (lib) return lib;
  try { lib = await import('https://esm.sh/nostr-tools@2'); }
  catch (e) { throw new Error(EN() ? 'Nostr library could not be loaded – are you offline?' : 'Nostr-Bibliothek nicht ladbar – bist du offline?'); }
  pool = new lib.SimplePool();
  return lib;
}
const EN = () => document.documentElement.lang === 'en';
const withTimeout = (promise, ms, msg) =>
  Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
// Wie Promise.allSettled, wartet aber nicht auf tote Relays: Haben genug geantwortet,
// bekommen die übrigen noch kurz Zeit. Auf dem Handy bleibt oft nur wenig davon.
const GRACE_MS = 800;
function settleSoon(promises, enough) {
  return new Promise((resolve) => {
    const out = promises.map(() => ({ status: 'rejected', reason: new Error(EN() ? 'too slow' : 'zu langsam') }));
    let open = promises.length, ok = 0, timer = 0;
    const done = () => { clearTimeout(timer); resolve(out.slice()); };
    promises.forEach((p, i) => p.then((value) => { out[i] = { status: 'fulfilled', value }; ok++; }, (reason) => { out[i] = { status: 'rejected', reason }; })
      .then(() => { if (!--open) done(); else if (ok >= enough && !timer) timer = setTimeout(done, GRACE_MS); }));
  });
}
const errorsOf = (results) => results.map((r, i) => (r.status === 'rejected' ? `${RELAYS[i]}: ${r.reason?.message || r.reason}` : null)).filter(Boolean);

// Gruppe: Conversation Key aus eigenem Private + eigenem Public Key des
// Gruppenschlüssels → alle mit dem Gruppenschlüssel können entschlüsseln.
async function groupKeys(groupSkHex) {
  const n = await nostr();
  const sk = n.utils.hexToBytes(groupSkHex);
  const pk = n.getPublicKey(sk);
  return { n, d: D_PREFIX + pk, ck: n.nip44.getConversationKey(sk, pk) };
}

// Öffentlicher Schlüssel zu einem privaten (für den Geräte-Link)
export async function keyFromSecret(skHex) {
  const n = await nostr();
  return n.getPublicKey(n.utils.hexToBytes(skHex));
}

// Neues Schlüsselpaar (für die Gruppe oder für eine Person)
export async function newKey() {
  const n = await nostr();
  const sk = n.generateSecretKey();
  return { skHex: n.utils.bytesToHex(sk), pkHex: n.getPublicKey(sk) };
}

// Alle Pläne der Gruppe: pro Person das neueste gültige Event.
export async function fetchAll(groupSkHex) {
  const { n, d, ck } = await groupKeys(groupSkHex);
  const results = await settleSoon(RELAYS.map(async (url) => {
    await withTimeout(pool.ensureRelay(url, { connectionTimeout: CONNECT_MS }), CONNECT_MS + 500, EN() ? 'no connection' : 'keine Verbindung');
    return withTimeout(pool.querySync([url], { kinds: [KIND], '#d': [d] }, { maxWait: QUERY_MS }), QUERY_MS + 1000, EN() ? 'no answer' : 'keine Antwort');
  }), 3);   // eine mehr als beim Speichern: So ist immer ein Relay mit dem neuesten Stand dabei
  const answered = results.filter((r) => r.status === 'fulfilled').length;
  if (!answered) throw new Error(EN() ? 'No relay reachable' : 'Kein Relay erreichbar');
  const newest = new Map();
  for (const ev of results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))) {
    if (!n.verifyEvent(ev)) continue;
    const prev = newest.get(ev.pubkey);
    if (prev && prev.created_at >= ev.created_at) continue;
    let data;
    try { data = JSON.parse(n.nip44.decrypt(ev.content, ck)); } catch (e) { continue; } // nicht aus der Gruppe
    newest.set(ev.pubkey, { pubkey: ev.pubkey, created_at: ev.created_at, data });
  }
  return { members: [...newest.values()], answered, total: RELAYS.length, errors: errorsOf(results) };
}

// Veröffentlicht den eigenen Plan, signiert mit dem eigenen Schlüssel.
export async function publish(groupSkHex, mySkHex, data, baseCreatedAt = 0) {
  const { n, d, ck } = await groupKeys(groupSkHex);
  const created_at = Math.max(Math.floor(Date.now() / 1000), baseCreatedAt + 1);
  const ev = n.finalizeEvent({
    kind: KIND, created_at, tags: [['d', d]],
    content: n.nip44.encrypt(JSON.stringify(data), ck),
  }, n.utils.hexToBytes(mySkHex));
  const results = await settleSoon(
    pool.publish(RELAYS, ev, { maxWait: PUBLISH_MS }).map((p) => withTimeout(p, PUBLISH_MS, EN() ? 'timeout' : 'Zeitüberschreitung')), 2,
  );
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  return { ok, total: RELAYS.length, errors: errorsOf(results), created_at };
}

// Verbindungen verwerfen, z. B. nach einer Pause im Hintergrund. Die nächste Abfrage baut neue auf.
export function reconnect() {
  if (!pool) return;
  try { pool.close(RELAYS); } catch (e) { /* war schon zu */ }
  pool = new lib.SimplePool();
}

window.FahrplanGroup = { RELAYS, newKey, keyFromSecret, fetchAll, publish, reconnect };
window.dispatchEvent(new Event('fahrplan-group-ready'));

# Kongress-Kompass – 40C3 schedule planner

Personal schedule planner for the **40th Chaos Communication Congress (40C3)**: pick talks, plan arrival and departure times, compare plans with your group.
Static **PWA**, offline-first, no backend, no build step, no account. Group sync is end-to-end encrypted via **Nostr** (NIP-44, NIP-78).

`MIT` · `Vanilla JS` · `Tailwind CSS v4` · `Service Worker` · `Nostr`

> Unofficial planning aid, not affiliated with the CCC. Programme data comes from the public congress schedule API. The app UI is available in English and German.

**Live demo:** <https://itaintarco.github.io/kongress-kompass/>

---

## Try it

Each link opens the GitHub Pages demo. Nothing is sent anywhere: the selection lives in the URL and in your browser's `localStorage`.

| Example | Link | What you see |
|---|---|---|
| Empty app | [open](https://itaintarco.github.io/kongress-kompass/) | Your own schedule, still empty. Open the calendar or the list and tap **+** on a talk to add it. |
| Example plan (13 talks) | [open](https://itaintarco.github.io/kongress-kompass/#/mein?p=1DZAUAAIAAQCFAwCNAQAZAOQBALgCAD8AAQDFAQAPAAoA) | **Mein Fahrplan**: talks per day, breaks, room changes (“knapp!” = tight), talks at the same time as one block to pick from. |
| Same plan in the calendar | [open](https://itaintarco.github.io/kongress-kompass/#/kalender?day=1&p=1DZAUAAIAAQCFAwCNAQAZAOQBALgCAD8AAQDFAQAPAAoA) | Selected talks are highlighted in the room grid. |
| Simulated congress time | [open](https://itaintarco.github.io/kongress-kompass/?now=2026-12-27T11:45#/live?p=1DZAUAAIAAQCFAwCNAQAZAOQBALgCAD8AAQDFAQAPAAoA) | `?now=` fixes the clock: **Live Schedule** with “Jetzt” (running now, two overlapping talks) and “Als Nächstes” (next), “now” line in the calendar. |
| Demo group | [open](https://itaintarco.github.io/kongress-kompass/?demo=1&now=2026-12-27T11:45#/live) | **Live Schedule** with a made-up group (Anna, Bo, Cem): shared and overlapping talks, switch between people. |
| Talk list | [open](https://itaintarco.github.io/kongress-kompass/#/liste) | Full-text search, filters for day, main programme or everything else, category, room, language. |

If a link carries a plan and you already have one, the app asks: **Ersetzen** (replace), **Zusammenführen** (merge) or **Behalten** (keep).

Group sync works on the demo too: **Group → Create group** creates your own encrypted group (you can be in several); share the invite link only with people you trust.

---

## Features

| Area | Scope |
|---|---|
| Calendar | Rooms as columns, days, room filter, “now” line, highlight own talks |
| List | Starts at the current time; search and filters shrink to one line while scrolling; full-text search, filters day / main programme or everything else / assembly / category (tracks, plus workshops, meetups, podcasts, games … outside the main programme) / room / language / “only mine” |
| Live Schedule | View for on the go: the current and the next slot with all saved options, pick one (hides the alternatives) or skip, when to leave, switch between group members |
| My schedule | Starts at the current time; talks per day, day selector, now / next, where the others are, breaks, room changes; save several talks for the same time, pick one later, keep the rest as alternatives |
| Map | Vector map of the venue: tap a room for its location and what is on, estimated walking time between rooms, marks the room of your next talk |
| Statistics | Minutes per category, day, room and language, walking time, talk buddies (group members with the most shared talks) |
| Times | Arrive / leave per talk, notes |
| Plan link | Selection compressed into the URL fragment (`p=`) |
| Groups | Several groups at once, one plan per person, combined plan per group or for all, person filter, “only shared talks”, day selector, hide past talks, status per group |
| Multiple devices | Device link / QR code, three-way merge |
| Offline | Service worker, iOS home-screen app, update banner |
| Import | Hub favorites (`.ics`), Fahrplan app export (JSON), own JSON export; as a file or pasted text, parsed locally. Matched by GUID, else by numeric ID plus start or title |
| Hub link | Paste the personal favorites iCal link under Import: the plan follows the Hub (one-way, while the page is open), the add button opens the talk in the Hub. The link stays in `localStorage` |
| Export | JSON, `.ics` |
| Appearance | System / light / dark / auto (dark in the evening) |
| Language | English / German, switch at the bottom of the menu; *Auto* follows the browser language |

End-user guide: inside the app under **Guide** (German: **Anleitung**).

---

## Quick start

```bash
git clone https://github.com/itaintarco/kongress-kompass.git
cd kongress-kompass
python3 -m http.server 8765
```

Open <http://localhost:8765>. Any static web server works (GitHub Pages, Netlify, nginx, Apache).

| Parameter | Effect |
|---|---|
| `?now=2026-12-27T14:00` | fixed clock (testing, demos) |
| `?demo=1` | made-up group and plan from `data/demo.js`; kept apart from your real data and never synced. Start over: menu → Advanced → Reset device (only clears the demo) |
| `?standalone=1` | simulate the home-screen app |

`file://` runs without the service worker (no offline mode).

### GitHub Pages

The repository root is the site, there is nothing to build:

1. **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, folder `/ (root)`.
2. `.nojekyll` makes Pages serve the files unchanged.

All paths are relative (`./`), so the app runs in a sub-path such as `/kongress-kompass/`. The schedule API sends `Access-Control-Allow-Origin: *`, so any origin can load it.

---

## Structure

```
index.html            Markup, Tailwind theme, APP_VERSION
app.js                App logic, routing, rendering (no framework)
group.js              Nostr sync (ES module)
sw.js                 Service worker
data/schedule.js      Copy of the schedule (fallback) and names of cancelled events
update-schedule.mjs   Refreshes that copy (Node, needs the network)
data/venue.js         Halls, rooms and paths for the map and walking times
data/categories.js    Hand-checked categories for events without a track
data/event-info.js    Assembly, tags, language, links for events the feed lacks them for
update-event-info.mjs Refreshes that file from the Hub pages (Node)
data/demo.js          Made-up group for `?demo=1`
manifest.webmanifest  PWA manifest
icon.svg              App icon
.nojekyll             GitHub Pages: no Jekyll processing
```

External resources (loaded at runtime):

| Package | Source | Loaded |
|---|---|---|
| `@tailwindcss/browser@4` | jsDelivr | always |
| [`nostr-tools@2`](https://github.com/nbd-wtf/nostr-tools) | esm.sh | when a group is used |
| [`qrcode-generator@1.4.4`](https://github.com/kazuhikoarase/qrcode-generator) | esm.sh | for the QR code |

Routing is hash-based, `#/<view>?day=&e=&p=`. Views: `live`, `kalender`, `liste`, `mein`, `gruppe`, `vortragende`, `karte`, `statistik`, `anleitung`. The map also takes `o=<place>` and `von=<place>` (start of a route).

---

## Schedule data

- Source: `https://api.events.ccc.de/congress/2026/schedule.json`
- Events without an official room are missing there. They come from `https://api.events.ccc.de/congress/2026/ical/events/` (matched by GUID, about 1.8 MB, at most every 5 min) and appear in the calendar column “Ohne festen Raum”. The API docs list authentication for this endpoint, but it currently answers without; if it fails, the last loaded state stays.
- Both files are fetched independently: on start, every 10 min and when the app comes back to the foreground after more than 2 min. If one fails: retry after 30 s, then with growing delays up to 10 min, and a notice shows the age of the schedule
- Fallback: IndexedDB or `data/schedule.js`, whichever is newer. The schedule is too big for `localStorage` (Safari allows 5 MB, about 2.6 million characters)
- Saved talks missing from the loaded schedule stay saved, and “My schedule” shows their title, time and place

Refresh the fallback:

```bash
node update-schedule.mjs
node update-event-info.mjs
```

- **Assemblies:** each room in `schedule.json` names its assembly. For events without a fixed room or in the shared self-organized rooms, only the Hub page knows it, and browsers may not load that page from other sites. `update-event-info.mjs` collects assembly, tags, language and links into `data/event-info.js`. Events added later have none of this until the next run. Room and time are never taken from that file.
- **Changes:** the device remembers time and room of every saved talk (`meta.seen` in `localStorage`, not in the link) and shows old → new until confirmed.

---

## Venue data

`data/venue.js` holds hall outlines, rooms and the path network. The drawing is our own simplified one, based on room plan v4.1 and the room list on the congress website.

- **Room moved or renamed:** edit its entry in `places`; `names` lists further spellings used in the schedule. Rooms without an entry work as before, just without a map link.
- **Walking times** are estimates from the path length plus time per floor. Adjust them in `WALK`.
- “tight!” in My schedule: break shorter than the walk plus 3 min, or under 10 min if a location is unknown.

---

## Plan encoding (`p=`)

```
varint binary → deflate-raw (CompressionStream, if shorter) → base64url
prefix: 1 = raw, 2 = deflate
```

Per talk: ID delta to the previous ID, flags (1 = times, 2 = note, 4 = picked, 8 = skipped), optional arrive/leave (minutes from start), note (UTF-8).
Versions before 61 ignore the “picked” flag and drop it when they save, versions before 63 do the same with “skipped”.
Numeric IDs are not unique, each sub-programme counts on its own. Since version 76 all talks are therefore written to a second section: count, then per event the first 6 bytes of the GUID, flags, times and note as above. The first section is still read; it is only written for IDs from old links that match no event or several. If an old ID matches several events, “My schedule” asks which one was meant. Versions before 59 ignore the second section.
Rule of thumb: about 9 characters per talk, plus times and notes. The legacy format `t=CODE~arrive~leave~note,…` is still read.

---

## Group sync (Nostr)

```
group key (invite link)                     personal key
 ├─ NIP-44 encryption of all plans          └─ signs only your own plan
 └─ d-tag: mein-fahrplan-40c3:<group-pubkey>
```

| Aspect | Implementation |
|---|---|
| Event | kind `30078` (NIP-78, parameterized replaceable), content `{ name, p, rm? }` – only your own plan |
| Several groups | your plan is published into every group you are in, each time signed with that group's own personal key, so groups cannot link you; nothing read from one group is sent to another |
| Write access | relays replace only events of the same author → nobody can overwrite another person's plan, no conflicts between people |
| Deleting a member | nobody can delete another author's event, so your own event carries `rm: { <pubkey>: <created_at> }`; every client (version 63+) hides that plan until its author publishes a newer one |
| Saving | automatic, 2.5 s debounce, at once when the app goes to the background; errors retry on the next sync |
| Sync | on start, every 60 s while visible, `visibilitychange`, `online` |
| Own devices without a group | “Connect devices” creates a private group with only you in it (`solo: true`), hidden in the UI. The device link carries it as `gs=…:s` (version 78+) |
| Relays | `RELAYS` in [`group.js`](group.js) |
| Keys | only in the URL fragment, removed from the URL once stored in `localStorage` |
| Target size | 3–5 people |

**Invite link** `#/mein?g=<group>&gn=<group name>`

**Device link** `#/mein?gs=<group>:<sk>:<group name>:<name>,…&n=<name>&p=<plan>&t=<unix>` (all groups; the old single-group form `g=…&ich=…` still works)

- The plan in the link is the master; the target device replaces its plan after confirmation.
- After that only newer states of your own plan, from any group, win (`created_at > t`).
- Concurrent edits: three-way merge per talk (base / local / remote; compares arrive, leave, note).

**Security**

| Link | Allows |
|---|---|
| Invite (`g=`) | read all plans, add yourself, hide members (`rm`) |
| Device link (`ich=`) | change your own plan → send it only to yourself |

---

## iOS home-screen app

| Problem | Solution |
|---|---|
| Separate storage from Safari | “Link einfügen” / “Gruppe beitreten” (text field, no clipboard access) for device, plan and invite links |
| `start_url` drops the URL fragment | manifest without `start_url` → the current URL including `p=` is kept |
| Links always open in Safari | see above; one-time dialog on first launch (`fahrplan40c3:appIntro`), welcome card in an empty app |
| App runs in the background for days | update banner (see below) |
| Auto-zoom, notch, home indicator | 16 px inputs, `touch-action: manipulation`, `env(safe-area-inset-*)` |
| Status bar stays grey / black after menu or dialog | iOS takes the colour from the top edge of the page and keeps a dimmed overlay colour after it closes (`#808080` = white dimmed, `#05070d` = dark blue dimmed). Fix: on phones the opaque top bar (`#topbar`, z-95) always stays on top; overlay, menu, dialogs and detail sheet start below it (`.below-top`, `--top-h`). `theme-color` per light/dark is set in the HTML; switching light/dark in the running home-screen app reloads once |

---

## Service worker & updates

| Resource | Strategy |
|---|---|
| Navigation | network-first, 4 s timeout |
| Own files (`?v=N`) | stale-while-revalidate |
| Schedule API | network-first, 30 s timeout; the cached copy is marked with `X-Fahrplan-Cache` |
| Tailwind, esm.sh | stale-while-revalidate |
| `?vcheck=…` | never cached |

**Update detection:** `fetch('./?vcheck=…', { cache: 'no-store' })`, compares `window.APP_VERSION`.
Triggers: `visibilitychange` (at most every 2 min), `online`, 8 s after start, every 30 min. Result: “Neu laden” (reload) banner.

### Release

1. In `index.html`, set `window.APP_VERSION` **and** all six `?v=` (`data/schedule.js`, `data/venue.js`, `data/categories.js`, `data/event-info.js`, `app.js`, `group.js`) to the same new number (currently `85`).
2. GitHub Pages: push. Own web server: run `./build.sh` and upload the contents of `build/` (only the files the site needs; the script stops if the version numbers do not match).

New file names → no stale browser or CDN cache; `sw.js?v=N` registers again.
Cloudflare: script tags carry `data-cfasync="false"` (Rocket Loader).

---

## Data storage

| Data | Where |
|---|---|
| Selection | URL (`p=`), `localStorage` |
| Settings, filters, language | `localStorage` |
| Groups (keys, names, states) | `localStorage` (`fahrplan40c3:groups`; the old `fahrplan40c3:group` is moved over on first start) |
| Hub favorites link | `localStorage` (`fahrplan40c3:hub`), on this device only: not in links, group sync or the second copy |
| Schedule, events without a room | IndexedDB `kongress-kompass` (moved over from `localStorage` on first start of version 78), service worker cache |
| Second copy of plan and groups | IndexedDB; restored if `localStorage` was cleared |

**Reset device:** deletes all `fahrplan40c3*` keys in `localStorage`/`sessionStorage`, the copies in IndexedDB and (when online) the `fahrplan-*` service worker caches. Confirmed by typing `reset`. Nothing is sent; other devices and relay events stay.

No tracking, no cookies, no analytics.

---

## License

[MIT](LICENSE) for the code of this project.

Not covered: programme data in `data/schedule.js` (congress schedule API; rights remain with speakers and organisers) and bundled libraries (Tailwind CSS, nostr-tools, qrcode-generator; each under its own license).

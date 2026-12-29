# Architecture

The live site is `desk/` with the accounts API from `accounts/` beside it. The .NET API runs only on the owner's computer.

```
visitor's browser ── desk/ ──▶ accounts/ (Vercel functions) ──▶ PostgreSQL (Neon)
        │
        └──▶ Gmail, when the visitor sends a letter from their own address

owner's computer ── desk/ ──▶ api/ (ASP.NET Core) ──▶ SQL Server, the owner's mailbox and job tracker
```

## The page: `desk/`

Plain JavaScript modules without a build step. `app.js` starts `panel/index.js`, which puts the parts together.

| Folder or file | Holds |
|---|---|
| `panel/index.js` | The shared state, and the order in which the parts start |
| `panel/city-map.js`, `camera.js`, `controls.js` | The map, how it moves, and its buttons |
| `panel/list.js`, `card.js`, `views.js` | The list, one company, and moving between views |
| `panel/apply.js` | A visitor's letter: writing, sending, recording |
| `panel/route.js`, `trip.js`, `follow.js` | The way there, its panel, and leading the visitor along it |
| `trip-guide.js`, `trip-progress.js`, `trip-roads.js`, `trip-transit.js`, `voice.js` | The words of each direction, which leg the visitor is on, street routes, metro and bus plans, and the voice. The first four know nothing about the page |
| `panel/owner-mail.js`, `owner-mail-many.js` | Sending from the owner's computer |
| `dashboard/` | `record.js` reads an application, `view.js` draws, `tracker.js` acts |
| `companies.js`, `contacts.js`, `basemap.js`, `geo.js`, `motion.js`, `dom.js` | Data and helpers that know nothing about the panel |
| `mine.js`, `send.js`, `cv-letter.js` | The accounts API, Gmail, and the letter made from a CV |

**One state, in one place.** A value that more than one part reads or writes lives in `newState()`. A value that only one
part needs stays inside it.

**Parts start in order.** Each one receives `app`, takes what earlier parts gave, and returns what it adds. When a part needs a
later one it calls it through `app`, so that dependency is visible.

**Slow work checks that it is still wanted.** `state.turn` changes with each company and `state.hand` each time the visitor moves
the map. An animation or a request that finishes late compares them and stops.

## The phone app: `mobile/`

React Native with Expo. Files in `desk/` that know nothing about a page are used by both: `trip-*.js`, `company-list.js`, `english.js`,
`application-record.js`, `account-words.js`, `cv-letter.js`, `cv-text.js`, `geo.js` and the data. They must stay free of `window`, `document` and `localStorage`.

| File | Holds |
|---|---|
| `src/engine.js` | One trip from choosing the way to the door. It gets the voice, the clock and the plans from outside, so Node can test it |
| `src/device.js` | The phone: its place, its voice, vibration, and the notification |
| `src/trip.js` | Joins the two, and tells the screens when to draw |
| `src/city-map.js`, `list.js`, `company.js`, `way.js` | The map, the companies, one company, and the way there |
| `src/api.js`, `account.js` | The accounts API with a session kept in the encrypted store, and what is known about the visitor |
| `src/letters.js`, `apply.js`, `reader.js` | The letter, handing it to the mail app, and reading the CV in a hidden page |
| `src/board.js`, `gate.js`, `me.js` | The applications, signing in, and the account |
| `src/screen.js`, `motion.js`, `opening.js`, `cheer.js` | Where the visitor is, and how things move. Every movement has a still version |

**Positions move the trip, never a timer.** Android stops the timers of an app when the screen is off, but it keeps sending positions
while the notification is shown.

## Accounts: `accounts/`

`handlers.js` turns a `Request` into a `Response` and receives its database as a function. The same code runs on Neon in
production and on an in-memory PostgreSQL in the tests.

- Passwords are kept as scrypt hashes, and session cookies as hashes only.
- Attempts are limited by address and by account. Requests from another site are refused.
- `google-proof.js` checks Google's signature before a forgotten password can be replaced.
- Google's permission to send mail never reaches the server. The letter goes from the browser to Gmail.

`scripts/make-public.mjs` builds the site, leaves private files out, and writes the security headers. Its `POLICY` lists every
address the page may load from or talk to, so a new outside service has to be added there.

## The local API: `api/`

Dependencies point inwards only:

```
WhereToWork.API ──▶ Infrastructure ──▶ Application ──▶ Domain
```

| Project | Holds | Must not know about |
|---|---|---|
| Domain | Entities, enums, base types | EF Core, ASP.NET, JSON |
| Application | DTOs, validators, services, repository interfaces, exceptions | EF Core, SQL Server, HTTP |
| Infrastructure | `AppDbContext`, configurations, migrations, repositories, Identity user, seeder | Controllers |
| API | Controllers, exception handling, Swagger, CORS, startup | SQL, queries |

**One repository, for companies.** Its filtering is shared by two endpoints. Entities without real query logic do not get one.

**District is an entity.** Free text would give "Olaya", "Al Olaya" and "العليا" as three districts.

**Errors are RFC 9457 `ProblemDetails`,** made in one place. Unexpected errors return a trace id, never the exception text.

**Every company says where it came from.** `IsDemo` marks fictional records, which only the tests use. Imported companies are
`Listed`: real, with a position that nobody has checked. The importer never changes one that is `Verified`.

## Tests

| What | Where | Runs on |
|---|---|---|
| The page in a real browser | `e2e/` | Playwright. Google, Gmail and the map servers are replaced, so nothing is ever sent |
| Accounts | `accounts/test/` | PostgreSQL in memory |
| Local API | `api/tests/` | SQL Server |

GitHub Actions runs all three, with lint and formatting, on every push to `main` and every pull request.

## The first version: `web/`

An Angular 22 app over the .NET API. It is kept for reference and is not deployed.

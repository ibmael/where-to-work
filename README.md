# WhereToWork: companies in Riyadh

An aerial map of 1001 companies in Riyadh for people looking for work. Find a company by name, field or district, open its
careers page, and see how to get to its door by metro, bus or car. In Arabic (RTL) and English.

![WhereToWork](desk/cover.jpg)

**Live:** https://wheretowork-riyadh.vercel.app

## What is in here

| Folder | What it is |
|---|---|
| `desk/` | The live site: plain JavaScript modules, MapLibre GL and Web Audio, with no build step |
| `mobile/` | The Android app, in React Native with Expo. It shares the trip logic, the words and the companies with `desk/` |
| `api/` | ASP.NET Core API over SQL Server: the companies, sending your CV, and reading your job search record |
| `web/` | The first version of the site, in Angular 22 |
| `tools/`, `scripts/` | Data import, publishing and local start-up |

The page has a second side that exists only on your own computer: it sends your CV from your own mailbox and shows who
answered. `desk/owner.js` decides, and the public copy contains none of that data. Visitors get their own
dashboard instead: they sign up with the email they apply with and their CV (PDF, up to 3 MB), and send it to a company with a letter written from it (`accounts/`).
`desk/cv-letter.js` writes their application from the words of that CV, in the browser. See [ROADMAP.md](ROADMAP.md) for what is not built.

## Where the data comes from

| What | Source | How sure |
|---|---|---|
| 1001 companies | Overture Maps, December 2026 (CDLA-Permissive-2.0, Apache-2.0, CC0) | Real, but nobody has checked them one by one. 183 software companies were added by hand: `tools/places/software.json` says which, and each one's place matches the address or phone on its own site, or a second source |
| Districts, tower outlines, heights, streets | OpenStreetMap (ODbL) | Mostly right, with gaps |
| Tower facades and colours | Written for this project | Approximate. The data has no facades |
| Aerial photos | Esri World Imagery | Real |
| Metro and bus stops and lines | Open data of the Royal Commission for Riyadh City (2024 for buses) | Real. Minutes are estimates |
| Websites and LinkedIn pages | Overture Maps, and links on the companies' own sites | 820 companies have a site, 421 a LinkedIn page. Sites that no longer exist were removed in December 2026 |
| Careers pages | Collected from the companies' own sites | 284 companies have one |
| Walk around the company | Outlines: Overture Maps (OpenStreetMap and Microsoft, ODbL). Streets: OpenFreeMap. Ground height: AWS Terrain Tiles. Drawn with three-map-terrain | Places, outlines, streets and roof photos are real. Walls are drawn, and most heights are estimated from the size of the building |
| "360° photo" | Link to Google Maps, no key | Real, but the nearest photo can be indoors or next door, and many side streets have none |

`tools/places` rebuilds the company list, and `web/scripts/build-towers.mjs` rebuilds the towers. The import
skips restaurants, shops, branches, government offices, and places with only a mobile number. Overture files many
software companies under the wrong kind, so `software.json` brings those back.

## Stack

Angular 22, Tailwind CSS 4, Mapbox GL JS (MapLibre GL without a token) · ASP.NET Core on .NET 10, EF Core 10 ·
SQL Server

## Run it

You need Node 22 or later, a .NET SDK 10 or later with the ASP.NET Core 10 runtime, and SQL Server.

**API**, on http://localhost:5080 with Swagger at `/swagger`:

```bash
dotnet run --project api/src/WhereToWork.API
```

In Development this creates the `WhereToWork` database on `localhost`, applies migrations and imports the companies.

**Web app**, on http://localhost:4310, in a second terminal:

```bash
npm --prefix web install
npm --prefix web start
```

## Send your CV from your own mailbox

`POST /api/v1/applications` sends one message with your CV attached, through your own Gmail. It answers only on
your computer, only to the sites in `Cors:Origins`, and never in production. Save the mailbox once, in PowerShell 7:

```powershell
./scripts/set-mail.ps1 -CvPath C:\path\to\cv.pdf
```

It asks for a [Gmail app password](https://myaccount.google.com/apppasswords) and keeps it in .NET user secrets, outside
the repository. Restart the API afterwards. Gmail limits
how many messages an account may send in a day, so send a few at a time.

## Follow up on your applications

The API can read a job search folder on your computer and show what you applied to, who answered, and the roles still open.
`tracker/tracker.csv` in that folder stays the only record: an email sent from the map adds a row, a new status changes
only its own row, and an address that already had an email is refused. It answers only on your computer, like sending.

```powershell
./scripts/start-desk.ps1 -JobSearch "C:\path\to\job-search"
```

This opens your own desk at http://localhost:4330. Three things stay on your computer and are ignored by Git: `desk/letter.js`
(copy `letter.example.js`), `desk/contacts.json` with the mailboxes you collected, and your sound clips in `desk/sounds/`.
Add `?visitor` to the address to see the public version. To skip the parameter, save the folder in `scripts/desk.local.json`.

## Publish

The public site is a copy of `desk/` without the private files, plus the accounts API from `accounts/`. It does not need the .NET API.
Accounts need a Postgres database whose address is in `DATABASE_URL` on Vercel. Create the tables once with
`node --env-file=.env scripts/set-up-accounts.mjs`. To try it all here on an empty database, run `npm install` and `npm test`
in `accounts/`, then `node scripts/make-public.mjs` and `node scripts/site-local.mjs`.

```bash
node scripts/make-public.mjs
vercel deploy site --prod --project wheretowork-riyadh
```

## Checks

```bash
npm install
npm install --prefix accounts
npm run lint
npm test
npm test --prefix accounts
```

`npm test` opens the site in Chrome with Google, Gmail and the map servers replaced, so it never sends anything. The same checks
run on GitHub after every push. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the code is divided.

## Following a trip

"Let's go" leads the visitor to the door: each turn of the walk to the station, which train to take and when to get off, then
each turn of the walk to the company, with the arrival time and a voice when the device has one for that language.

- There is no GPS under the ground. The panel says how many stops to count, and a button moves the trip on by hand.
- Leaving the walking route brings a new one from where the visitor stands.
- The page has to stay open with the screen on. Browsers stop giving the place to a page in the background.
- A station is one point on the map, so the first steps after an exit may differ from what the visitor sees.

## The Android app

`mobile/` has the map, the search, the way there, and the visitor's account: signing up with a CV, applying, and following the answers.
It uses the same accounts and the same server code as the site.

- **With the screen off.** Android lets an app follow the phone only while it shows a notification, so the notification carries the
  next direction and is readable on the lock screen. It leaves when the visitor arrives or stops.
- **Applying.** The letter is written from the CV on the phone, then opens in the visitor's own mail app with the CV attached. They press send
  there, and tell the app when they did. The app cannot see whether a letter left, and never asks for access to their mail.
- **Signing in.** The session is kept in Android's encrypted store. A forgotten password is confirmed by Google on the site, at `/?forgot`.
- **Permissions.** The precise place while the app is in use, and notifications. It never asks for the place "all the time".
- **Built on GitHub.** `.github/workflows/android.yml` builds the app, goes a whole trip on an emulator with
  the screen locked, and on another one signs up, applies and follows up against a server of its own.
  Every push to `main` that changes the app replaces the file in Releases.
- **Trial signature.** The file is signed with React Native's public test key. A real key is needed before Google Play, and people who
  have the trial version will have to install the app again then.

```powershell
cd mobile; npm ci; npm test
```

## Limits of the public site

- **Sending from the map.** With a Google client ID in `desk/google.js`, the letter and the CV leave from the visitor's own Gmail after Google asks them. Google calls this permission `gmail.send`; it cannot read mail, and nothing is kept on the server. Without the ID, or with another mail provider, their own mail opens with the letter in it and they attach the CV themselves. To get the ID: in Google Cloud turn on the Gmail API, fill in the consent screen with the scope `gmail.send`, then create an OAuth client of type *Web application* with the site's address as an authorized JavaScript origin.
- **Company addresses.** `make-public.mjs` puts one address for each company beside the API, never in the page. Someone who is signed in gets them one at a time.
- **LinkedIn.** `desk/linkedin.json` holds the pages that companies link to from their own site. The others open LinkedIn's search.
- **Moving your tracker.** `node --env-file=.env scripts/move-tracker.mjs <email>` copies the local tracker into your account. Changes do not travel back, and running it again puts the tracker's version over changes made on the site.
- **Letters.** Some programs store Arabic in a PDF as scrambled shapes. Those lines are left out, and the visitor completes the letter.
- **Accounts.** Emails are not verified at sign-up, because the site does not send mail yet. A lost password can be reset for Gmail and Google Workspace addresses, which Google confirms (`accounts/google-proof.js`); other addresses have no way back in.
- **Aerial photos.** Without a Mapbox token the map uses Esri World Imagery, which is fine for trying the
  project locally. **The live site still uses it.** A public site with real traffic needs its own licensed access, such as an ArcGIS key.
- **Routes.** Cars use OSRM's public demo server, and walks use the one that FOSSGIS runs for OpenStreetMap. Both are free and neither is meant for real traffic. Change
  the addresses in `desk/trip-roads.js` and in the `POLICY` of `scripts/make-public.mjs` (or `WTW_ROUTING_URL` for `web/`) to your own OSRM server. A visitor's start point is sent to whichever server is set.
- **HTTPS.** Browsers only share a visitor's location with secure pages (and `localhost`).
- **Mapbox mode is not fully tested.** The engine loads and a rejected token shows an error, but nobody has
  run the full map with a valid token yet.

## Environment variables

| Variable | Used by | Default | Notes |
|---|---|---|---|
| `ConnectionStrings__Default` | API | Local SQL Server in Development, none elsewhere | Required in production |
| `Cors__Origins__0` | API | `http://localhost:4310` in Development | The web app's address |
| `Database__MigrateOnStartup` | API | `true` in Development only | |
| `Database__ImportPlaces` | API | `true` in Development only | Imports the real companies. Needs the setting above |
| `Database__SeedDemoData` | API | `false` | Adds 135 fictional companies, used by the tests |
| `WTW_API_URL` | Web | `http://localhost:5080` | |
| `WTW_ROUTING_URL` | Web | `https://router.project-osrm.org` | An OSRM server |
| `WTW_MAPBOX_TOKEN` | Web | empty | Public `pk.` token. Limit it to your site's address in Mapbox |
| `WTW_TEST_SQL` | Tests | LocalDB | Server part of a connection string |

For the web app, copy `web/.env.example` to `web/.env`. The values are written to `public/env.js` on every
start and build, and visitors can read them, so never put a secret there.

## Database migrations

Run these from `api/`:

```bash
dotnet tool restore
dotnet ef migrations add <Name> -p src/WhereToWork.Infrastructure -s src/WhereToWork.API -o Persistence/Migrations
dotnet ef database update -p src/WhereToWork.Infrastructure -s src/WhereToWork.API
```

For production, create a script to review and run yourself:

```bash
dotnet ef migrations script --idempotent -p src/WhereToWork.Infrastructure -s src/WhereToWork.API -o migrate.sql
```

## Tests

```bash
dotnet test api/WhereToWork.slnx
npm --prefix web test
```

The API tests create a temporary database and drop it afterwards.

## API

| Endpoint | Returns |
|---|---|
| `GET /api/v1/companies?search=&category=&district=&page=&pageSize=` | One page of companies |
| `GET /api/v1/companies/map?search=&category=&district=` | Every match as a map point |
| `GET /api/v1/companies/{slug}` | One company |
| `GET /api/v1/categories`, `GET /api/v1/districts` | Filter values with counts |
| `GET /health` | API and database state |

## More

[ARCHITECTURE.md](ARCHITECTURE.md) · [ROADMAP.md](ROADMAP.md) · [Task checklist](docs/TASKS.md)

## Licence

The code is under the [MIT licence](LICENSE). The data, map images and libraries keep the licences of their owners, listed above.

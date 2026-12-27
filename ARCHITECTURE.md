# Architecture

## Shape

```
web/  Angular app ──HTTP──▶  api/  ASP.NET Core ──EF Core──▶  SQL Server
```

Dependencies in the API point inwards only:

```
WhereToWork.API ──▶ Infrastructure ──▶ Application ──▶ Domain
```

| Project | Holds | Must not know about |
|---|---|---|
| Domain | Entities, enums, base types | EF Core, ASP.NET, JSON |
| Application | DTOs, validators, services, repository interfaces, exceptions | EF Core, SQL Server, HTTP |
| Infrastructure | `AppDbContext`, configurations, migrations, repositories, Identity user, seeder | Controllers |
| API | Controllers, exception handling, Swagger, CORS, startup | SQL, queries |

## Decisions

**The user lives in Infrastructure.** `ApplicationUser` inherits from ASP.NET Core Identity, so placing it in
Domain would tie Domain to a framework. `Favorite` and `JobApplication` keep a `UserId`; the foreign key is
declared in Infrastructure.

**One repository, for companies.** Its filtering is shared by two endpoints. Entities without real query logic
do not get a repository just for symmetry.

**District is an entity.** The filter needs stable keys and names in both languages. Free text would give
"Olaya", "Al Olaya" and "العليا" as three districts.

**Both languages travel in every response.** Names are returned as `{ "en": …, "ar": … }`, so switching
language needs no new request.

**Reads only, for now.** Company write endpoints wait for authentication (Phase 4). An open `POST /companies`
would be a hole, not a feature.

**Errors are RFC 9457 `ProblemDetails`,** produced in one place (`GlobalExceptionHandler`). Unexpected errors
return a trace id and never the exception text.

## Data honesty

Every company carries its provenance:

| Column | Meaning |
|---|---|
| `IsDemo` | The record is fictional. Only the tests use these |
| `LocationPrecision` | `DistrictApproximate` or `Verified` |
| `SourceUrl`, `VerifiedAtUtc` | Where and when a real record was checked |

A check constraint rejects a row that is both demo and `Verified`. Imported
companies are `Listed`: real, with a position from open data that nobody has checked. `PlacesImporter` finds a
row by its source address and never changes one that is `Verified`.

## Nearby search (later)

Coordinates are `decimal(9,6)` latitude and longitude, with range constraints. To add spatial search, a future
migration adds a computed column and an index, without touching existing data:

```sql
ALTER TABLE Companies ADD Location AS
  geography::Point(Latitude, Longitude, 4326) PERSISTED;
CREATE SPATIAL INDEX IX_Companies_Location ON Companies(Location);
```

`ICompanyRepository` is the only place that would need a new query.

## Frontend

```
web/src/app/
  core/       config, i18n, API client
  features/explore/
    data/     models and the store (signals)
    map/      engine loader, city style, 3D towers, street map, company markers, route layer, map component
    walk/     walking through the streets around a company, loaded on demand
    trip/     visitor's position, route requests, live progress, turn instructions
    ui/       landing, search, sectors, results, company panel, trip panel, states
```

**The store owns state, components render it.** `ExploreStore` holds filters and results. The map and the list
read the same signals, so they cannot disagree.

**Two map engines, one code path.** Mapbox GL JS is the intended engine and needs a token. With no token the
app loads MapLibre GL with OpenFreeMap tiles, so a new developer sees a working map. Both are lazy loaded and
only one is downloaded. `map-engine.ts` is the only file that knows which is in use, and the app says on
screen when it is running on the fallback.

**The city itself is the interface.** The landing page and the map are one route and one map. The landing
page is a sheet with a window cut in it. Opening the map widens the window until the sheet is gone.

**What is real on the preview map, and what is not:**

| Part | Source |
|---|---|
| Ground, streets, low roofs | Aerial photos from Esri World Imagery |
| Building outlines, heights, street names | OpenStreetMap, through OpenFreeMap tiles |
| Kingdom Centre, Al Faisaliah, Al Majdoul | OpenStreetMap outlines, shaped by `scripts/build-towers.mjs`. Curves are approximate |
| Other buildings over 28 m | OpenStreetMap outlines and heights, lit with three.js. Lower ones stay flat in the photo |
| Facade colours and windows | Approximate, because the data has none |
| Cars | Only those in the aerial photos |

Buildings of unknown height stay flat, so the photo shows their real roof.

**Never animate street layers.** Changing `line-dasharray` makes MapLibre reload every street and building
tile on each step, and it loses company marker updates. The route has its own small source instead.

**Sectors hold categories.** `CompanyCategory.ParentId` gives two levels. The filter accepts either, and a
sector includes everything inside it.

**Search text is stored normalised.** `SearchText.Normalize` merges letter case, accents and Arabic spelling
variants (أ إ آ ا, ة ه, ى ي). It runs on save and on each query, so both sides always match. Every word of a
query must appear in the company, its district, its category or its sector.

**Per-frame values stay out of Angular.** Marker, position and route movement writes to the map, not to signals.
`prefers-reduced-motion` replaces flights with jumps.

**A trip is one small state machine.** `Trip` moves through `locating`, `planning`, `ready`, `moving` and
`arrived`, and asks for a new route after 70 m off the line, at most every 10 seconds. A blocked position, a
start outside Riyadh and a failed route each have their own state with a way forward. The position stays in
the browser, except for the start point sent to the routing server.

**Saved companies stay in the browser.** `SavedCompanies` keeps the list in `localStorage` with the same steps as
`ApplicationStatus` in the API, so it can move to accounts later. It checks what it reads and says so when the
browser refuses to store a change.

**The public site has no server.** `scripts/make-site.mjs` copies the API's answers into `data/snapshot.json`.
When `apiUrl` is empty, `snapshot.ts` answers the same requests from that file, with the same search rules as
`CompanyRepository.Filter` and `SearchText.Normalize`. Change them together.

**The walk is modelled, because no photographed 3D city of Riyadh exists.** Google's Photorealistic 3D Tiles were
tried on 28 December 2026: in Riyadh they are flat aerial photos, and Kingdom Centre lies on the ground. So
`walk/` draws the streets with three-map-terrain from free data that needs no key. `houses.ts` reads Overture's
building outlines straight from its public archive and adds a likely height where there is none. `walk-scene.ts`
puts the aerial photo of each roof on that roof, loads tiles as the visitor moves, and stops them at walls.
Overture deletes a release after two months, so the newest one is looked up each time.

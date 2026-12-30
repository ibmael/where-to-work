# Task checklist

## Phase 1
- [x] Clean Architecture solution (Domain, Application, Infrastructure, API)
- [x] Entities and configurations: Company, CompanyCategory, District, Job, Favorite, JobApplication
- [x] Identity tables (schema only, no endpoints yet)
- [x] Initial migration on SQL Server
- [x] 1001 real companies imported from open data, labelled as unconfirmed
- [x] Search in Arabic and English, with spelling variants
- [x] Landing page with a live window on the city
- [x] Aerial photos, lit 3D towers from real outlines and heights, and a plain street map
- [x] Company list, map, details, categories and districts endpoints
- [x] Validation, exception handling, Swagger, health check
- [x] Unit and integration tests
- [x] Angular shell: map, search, filters, results, company panel
- [x] English and Arabic with RTL
- [x] Loading, empty and error states

## Phase 2
- [ ] Directory page on the paged endpoint
- [ ] A way to confirm imported companies
- [ ] Company logos

## Phase 3
- [ ] Clustering when zoomed out
- [x] User location
- [x] Directions, live tracking and a Google Maps link
- [x] Walk through the streets around a company, from free data
- [x] Link to the nearest 360° photo
- [x] Saved companies with status, appointment and note, kept in the browser

## Phase 4
- [ ] Register, login, logout, JWT with refresh
- [ ] Admin role and company write endpoints
- [ ] Move saved companies to accounts
- [ ] User menu

## Phase 5
- [ ] Jobs endpoints and filters

## Phase 6
- [ ] End-to-end tests, accessibility audit, bundle budget
- [x] Public site on Vercel, without the API
- [ ] CI, and hosting for the API

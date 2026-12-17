# CarRental.Angular

A standalone Angular SPA for managing the fleet through the **CarRental.Api** ASP.NET Core project.

The application is a classic client-side SPA (no SSR/SSG). It talks to the real
CarRental API, uses Angular Material for controls and dialogs, Transloco for
runtime EN/PL switching and Playwright for end-to-end verification.

## Quick start

### Option A — Visual Studio Code, one F5

Open the repository root (`CarRental`) in VS Code and press **F5**, choosing the
**CarRental** compound configuration. It:

1. Checks that ports 4200 and 5133 are free. If a port is busy, stop the
   conflicting task before pressing F5 again.
2. Builds the API and Angular in parallel. VS Code launches the API under the
   C# debugger from `CarRental.Api` (for the relative SQLite path) on port 5133
   and runs `scripts/serve-dist.mjs` under the Node debugger on port 4200.
3. Waits up to 90 seconds for the API, the frontend and valid responses from
   both `/Cars` and `/Cars/statistics` through the proxy, then opens
   `http://127.0.0.1:4200/dashboard` in Chrome.

Press **Shift+F5** to stop all three debug sessions together.

The compound is defined in the root `.vscode/launch.json` and
`.vscode/tasks.json`. The startup checks run in `.vscode/f5.mjs`.
The workspace recommends the C# and Angular Language Service
extensions.

### Option B — manually

#### 1. Start the API (HTTP profile, port 5133)

```powershell
Set-Location -LiteralPath 'D:\Dane\Projekty\Nauka C#\CarRental\CarRental.Api'
dotnet run --launch-profile http
```

Run it from the `CarRental.Api` directory: the API uses a relative SQLite
connection string (`Data Source=carrental.db`), so the working directory decides
which database file is opened.

#### 2. Start the Angular application

```powershell
Set-Location -LiteralPath 'D:\Dane\Projekty\Nauka C#\CarRental\CarRental.Angular'
npm install
npm run start:dist
```

Open **http://127.0.0.1:4200/**.

`npm run start:dist` builds the production bundle and serves it through
`scripts/serve-dist.mjs`, a small dependency-free HTTP server that proxies
`/Cars` and `/Pricing` to `http://127.0.0.1:5133` and falls back to `index.html` for SPA routes.

> **Important — path containing `#`**
>
> This repository lives under `...\Nauka C#\...`. Vite (used by `ng serve` and
> the Angular unit-test runner) treats `#` as a URL fragment and cannot load
> some of its own modules from such a path. Therefore `npm start` (`ng serve`)
> is **not usable in this exact location**.
>
> Use `npm run start:dist` instead. If you move or rename the project to a path
> without `#`, `npm start` works normally and uses `proxy.conf.json`.
> Unit tests already handle this path automatically (see below).

## Stack and versions

| Tool | Version |
| --- | --- |
| Node.js | 26.13.1 |
| npm | 11.20.0 |
| Angular / Angular CLI | 22.3.3 / 22.3.1 |
| Angular Material + CDK | 22.3.3 |
| TypeScript (strict) | 6.0.3 |
| RxJS | 7.8.2 |
| Transloco | 8.4.1 |
| Playwright | 1.66.0 |
| Vitest (Angular unit-test builder) | 5.1.2 |
| CarRental.Api | ASP.NET Core, .NET 10, EF Core, SQLite |

The app uses standalone components, signals for local state, RxJS for HTTP,
reactive forms, Angular Router and SCSS. No NgRx, Bootstrap, React or Vue.

## API contracts used

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/Cars` | Returns **at most 10** cars, ordered by id |
| GET | `/Cars/statistics` | Total number of cars in the whole fleet (`int`) |
| GET | `/Cars/{id}` | Single car; `404` when missing |
| GET | `/Cars/search?brand=BMW` | **Exact** brand match; brand is URL-encoded |
| POST | `/Cars` | Rejects `dailyPrice <= 0` with `400` |
| PUT | `/Cars/{id}` | Rejects `dailyPrice <= 0`; `404` when missing |
| DELETE | `/Cars/{id}` | `404` when missing |
| POST | `/Pricing` | Accepts a positive `dailyPrice`, a positive integer `days` and a non-negative integer `lateDays` (defaults to 0). Returns `discountPercentage` in percentage points and `price`, `deposit`, `initialPayment`, `discountAmount`, `priceAfterDiscount`, `lateFee` and `finalPrice` in PLN. |

TypeScript model:

```ts
interface Car {
  id: number;
  brand: string;
  model: string;
  dailyPrice: number;
  isAvailable: boolean;
}
```

`API_BASE_URL` is configurable in `src/environments/environment.ts` (empty by
default = relative requests through the dev proxy / production proxy).

## Features

- **Dashboard** — fleet overview, four stat cards (total from
  `/Cars/statistics`, displayed/available/unavailable from the 10-car preview),
  preview table and a link to Vehicles.
- **Vehicles** — exact-brand search (Enter or button), Clear, client-side
  availability filter, PLN prices, details/edit/delete row actions, Add car.
- **Rentals** — select an available car from the first 10 returned by `GET /Cars`
  or enter a manual rate. The calculator sends the daily rate, rental duration
  and days late to `POST /Pricing`. The current endpoint accepts no car ID, so
  it cannot recheck the selected car's availability or rate.
  The summary requires all eight numeric fields, including zero discounts.
  The API bases the deposit and initial payment on the price before discount.
  It includes the discount and late fee in `finalPrice`. Angular formats the
  returned values without recalculating them.
- **Dialogs** — Angular Material/CDK dialogs with focus trap, ARIA labelling,
  Escape handling and protection against closing while a write is in flight.
- **Forms** — reactive forms, trimmed required text, positive decimal price
  (`120.50` and `120,50` both accepted). The client mirrors the API contract
  instead of inventing limits: there is no 60-character or 1,000,000 PLN cap.
  Prices are edited with their shortest exact JavaScript representation, so an
  untouched price is not rounded. A value that a JavaScript number cannot hold
  exactly is allowed but flagged in the form.
- **i18n** — EN/PL runtime switch, JSON dictionaries, `localStorage`
  persistence, locale-aware number/price formatting; PLN suffix in both
  languages. Brands and models are never translated.
- **Theme** — light/dark palette with persistence, Material system tokens
  adjusted to the brand palette.
- **Responsive shell** — Material sidenav; overlay drawer on phones, permanent
  sidebar on desktop, sticky topbar.
- **States** — loading spinners, empty states, filtered-empty state, API error
  panels with Retry, 404 state for a deleted vehicle, translated snackbars.

### Concurrency and stability

- `VehiclesStore` is provided at the **application** level, not per route.
  Reads still go through one `switchMap` pipeline with a token guard, while the
  single mutation lock survives navigation: leaving and re-entering Vehicles
  cannot start a newer write while an older one is still on the wire.
- Search ignores repeated submits for the same brand while it is loading.
- Retry repeats the **exact** failed request (list or brand search).
- Writes (`POST`/`PUT`/`DELETE`) are serialized by a single mutation lock; the
  UI disables conflicting actions while a write is pending.
- Write requests use `lastValueFrom` and are intentionally **not** aborted when
  the route is destroyed — the API may already be processing them. The store
  refreshes the active search/filter after a successful write and reports a
  failure through a snackbar even if its dialog was closed by navigation.
- A timeout, a dropped connection or an unreadable 2xx confirmation is treated
  as an **unknown write outcome**. The dialog keeps the entered data, blocks an
  immediate repeat of `POST`, and offers “Check current data”: a brand search
  for a create, a `GET` by id for an update/delete. `PUT`/`DELETE` may be
  retried explicitly after that check because they are idempotent at the HTTP
  level. A `POST` is not repeated from the same dialog.
- An explicit `404` for `PUT` refreshes the view and disables saving that id;
  the typed values stay visible. A `404` for `DELETE` means the vehicle is
  already gone and is treated as success.
- If a vehicle is deleted while its edit/details dialog is open for the same id,
  the dialog is closed. Deleting is blocked while a save is pending.
- Open dialogs are closed on route destruction; HTTP reads are aborted.

## Project structure

```text
src/app/
  core/
    api/           CarsApiService, ApiError + error translation mapping
    config/        API_BASE_URL token
    formatting/    decimal parsing, PLN/number formatting
    i18n/          Transloco loader, LanguageService
    models/        Car, CarInput
    theme/         ThemeService
  layout/
    shell/         MatSidenav shell, topbar title resolution
    sidebar/       navigation with Coming soon badges
    topbar/        section title, EN/PL, theme, decorative account icon
  shared/
    components/    icon, page header, status pill, empty/error states
    pipes/         pln, appNumber
  features/
    dashboard/     API-backed stats + preview table
    rentals/       rental cost calculator
    vehicles/
      components/  vehicle table, form/details/delete dialogs
      data/        VehiclesStore, form validators
    coming-soon/   placeholder module page
    not-found/     404 page
src/assets/i18n/   en.json, pl.json
e2e/specs/         Playwright tests (desktop + mobile)
e2e/support/       API helpers and formatters
e2e/scripts/       temporary-database API launcher
scripts/           static dist server, unit-test RxJS shim
```

## Build

```powershell
npm run build
```

Production output: `dist/car-rental-angular/browser`.

## Tests

### Unit tests (Vitest)

```powershell
npm run test:unit
```

43 tests cover decimal parsing/formatting, validators, `CarsApiService`
(including URL encoding, contract checks, timeout mapping and id mismatches)
and `VehiclesStore` concurrency (stale reads, repeated search, exact retry,
mutation lock, 404 handling, unconfirmed writes).

Because the workspace path contains `#`, `scripts/prepare-unit-tests.mjs`
copies RxJS and tslib to `%TEMP%\carrental-rxjs` and `vitest-base.config.mts`
aliases them there. The script is idempotent and runs automatically before
`npm test`.

### End-to-end tests (Playwright, Chromium)

```powershell
npx playwright install chromium   # once
dotnet build ..\CarRental.Api\CarRental.Api.csproj
npm run test:e2e
```

The suite starts:

1. `CarRental.Api` on `127.0.0.1:5133` with a **fresh, deterministic SQLite
   database** created from the initial migration schema plus five fixture cars
   (`%TEMP%\carrental-e2e`). The developer's `carrental.db` is not copied and
   not opened;
2. the production bundle through `scripts/serve-dist.mjs` on `127.0.0.1:4200`.

It refuses to start if port 5133 is already in use. On Windows Playwright
force-kills web servers, so the next run removes its own marked leftover
directory before creating a new one.

The end-to-end tests cover:

- dashboard numbers vs API, navigation;
- fleet selection, manual rates, pricing results, validation and retry on mobile;
- exact search, availability filter, Clear, empty/required search;
- add/details/edit/delete, validation (including whitespace and malformed
  grouping), single POST on double submit;
- network failure + Retry, exact retry of a failed search, slow responses;
- out-of-order details responses, 404 vehicle + retry;
- navigation during a pending read and during a pending PUT (global write lock);
- unconfirmed POST (unreadable confirmation) and POST timeout: no automatic
  repeat, verification via brand search;
- update of a vehicle deleted elsewhere, contract error for a mismatched id;
- price precision when only the brand/model is edited;
- result counter never describing a previous search;
- dialog ARIA/focus/Escape, EN/PL switch and persistence, PLN formatting;
- light/dark theme persistence, WCAG AA contrast of secondary text and the
  primary button;
- mobile drawer/table/dialog layout, long search terms, and the 1025 px filter
  layout with a permanent sidebar.

Artifacts: `e2e/screenshots/` (report screenshots), Playwright HTML report in
`%TEMP%\carrental-angular-html-report`.

## Known limitations and decisions

- `GET /Cars` returns only 10 rows and there is no pagination endpoint; the UI
  deliberately shows no fake pagination. Total fleet size comes from
  `/Cars/statistics`, while available/unavailable tiles describe only the
  displayed list and say so in the dashboard note.
- Brand search is exact (API behaviour). The UI states this and trims spaces.
- The availability filter is client-side because the API has no filter endpoint.
- The API has no CORS configuration; development and the dist server use a proxy
  instead of modifying the backend.
- There is no authentication in the API; the avatar is decorative.
- Client-side validation mirrors the API: brand/model may not be blank and the
  price must be greater than zero. No length or price ceiling is enforced.
- Tiny positive prices keep up to 8 fraction digits in the table so `0.001` is
  not shown as `0.00`. The edit form uses the exact JavaScript representation
  and warns when the typed value cannot be stored exactly.
- **Full duplicate protection needs backend support.** Without an idempotency
  key the client cannot prove that an unconfirmed `POST` was or was not
  committed; it only blocks an immediate repeat and offers a brand check. The
  check compares brand/model/price/availability and cannot distinguish two
  genuinely identical cars.
- **Cross-client conflicts need backend support too.** `PUT` replaces every
  field and the API has no version/rowversion column, so a save based on an old
  snapshot can overwrite a newer change made by another client. A concurrency
  token (ETag, version column) would be required to reject such writes.
- The model has no dates, so date formatting is not exercised yet.
- `ng serve` and Vite-based tooling cannot run from this `#`-containing path;
  `npm run start:dist` is the supported local workflow here.
- E2E runs Chromium (desktop + Pixel 7 emulation); Firefox/Safari, physical
  phones and screen readers were not tested.

## Screenshots

| File | View |
| --- | --- |
| `e2e/screenshots/dashboard-light.png` | Dashboard, light theme |
| `e2e/screenshots/vehicles-light.png` | Vehicles list |
| `e2e/screenshots/vehicle-form-add.png` | Add car dialog |
| `e2e/screenshots/vehicle-form-edit.png` | Edit car dialog |
| `e2e/screenshots/vehicle-details.png` | Vehicle details |
| `e2e/screenshots/vehicle-delete.png` | Delete confirmation |
| `e2e/screenshots/dashboard-dark.png` | Dashboard, dark theme |
| `e2e/screenshots/vehicles-pl.png` | Vehicles, Polish locale |
| `e2e/screenshots/mobile-vehicles.png` | Mobile list |
| `e2e/screenshots/mobile-add-car.png` | Mobile add dialog |
| `e2e/screenshots/mobile-menu.png` | Mobile navigation drawer |

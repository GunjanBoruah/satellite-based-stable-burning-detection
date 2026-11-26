# Fieldwatch — Satellite-Based Stubble Burning Detection Dashboard

A responsive environmental incident-management demonstration with a React/Vite dashboard, Leaflet/OpenStreetMap map, and Express/MongoDB API. **All included incident coordinates, counts, charts, and seed records are simulated demonstration data, not live satellite observations or verified fires.** A real satellite observation provider is not connected.

## Requirements

- Node.js 20+
- MongoDB Community Server or a MongoDB Atlas connection

## Setup

1. Install workspace dependencies:

   ```sh
   npm install
   ```

2. Configure the API:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

   Set `MONGODB_URI`, a unique `JWT_SECRET` of at least 32 characters, and a unique `ADMIN_PASSWORD` (at least 12 characters). The example credentials are for local setup only; change them before seeding. Never commit `server/.env`.

3. Seed the database with an administrator and clearly flagged simulated incidents:

   ```sh
   npm run seed
   ```

   Administrator email and password are controlled by `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`. The seed script also creates sample district accounts with random passwords; officers should register their own accounts and be assigned by an administrator.

4. Start both applications:

   ```sh
   npm run dev
   ```

   Open `http://localhost:3000`. The API listens at `http://localhost:5000`. To use another API origin, set `VITE_API_URL` in the client environment.

## Included functionality

- JWT sign-in, user registration, role-based protected routes, and admin-only user management.
- Separate `/admin/dashboard` and `/user/dashboard` pages, with role-aware redirects after sign-in.
- Incident search and filters, pagination, CSV export, admin status updates, new incident submissions, officer assignment API, and access-controlled details.
- Interactive Leaflet map with severity/status filters, marker details, coordinates, zoom controls, and OpenStreetMap attribution.
- District summaries, dashboard charts, profile updates, and field-report submission.
- API validation, bcrypt password hashing, request rate limiting, Helmet headers, and database-backed sample seeding.

The UI shows the sample feed when no API session can load incident data. Sign-in, write operations, user management, and report submission require the API and MongoDB to be running.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/profile`
- `GET/POST /api/incidents`, `GET/PUT/DELETE /api/incidents/:id`
- `POST /api/incidents/:id/assign`, `PUT /api/incidents/:id/status`
- `GET/POST /api/reports`
- `GET/PUT/DELETE /api/users/:id` (administrator only)
- `GET /api/health`

All API routes except health, register, and login require a bearer JWT; user administration and incident creation/edit/delete/assignment require administrator access.

## Build

```sh
npm run build
```


## NASA FIRMS near-real-time satellite feed

The Satellite Map can display active-fire detections from NASA FIRMS VIIRS (Suomi-NPP, NOAA-20 and NOAA-21). This is satellite-observed active-fire / thermal-anomaly data, not continuous satellite video and not a guarantee that every detection is agricultural stubble burning. Global FIRMS near-real-time data is generally available within about three hours of satellite observation.

1. Request a free NASA FIRMS MAP_KEY: https://firms.modaps.eosdis.nasa.gov/api/map_key/
2. Copy `server/.env.example` to `server/.env` (keep `.env` private).
3. Set `NASA_FIRMS_MAP_KEY=your_real_key` in `server/.env`.
4. Start the backend and frontend. The backend proxies NASA data so the MAP_KEY is never sent to the browser.
5. The map refreshes the NASA feed every 10 minutes. The API caches each requested Punjab/Haryana bounding box for 10 minutes.

The NASA integration requires an active MAP_KEY and network access from the backend. Without the key, the map shows an explicit configuration warning and does not fabricate satellite detections.

NASA documentation:
- Area API: https://firms.modaps.eosdis.nasa.gov/api/area/
- API guide: https://firms.modaps.eosdis.nasa.gov/content/academy/data_api/firms_api_use.html
- Active fire data and latency: https://firms.modaps.eosdis.nasa.gov/content/active_fire/

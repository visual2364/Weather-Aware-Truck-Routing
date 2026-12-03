# Weather-Aware Truck Routing (`WeatherRoute`)

A full-stack freight logistics web application that generates alternative heavy-duty truck routes, samples hourly weather forecasts along checkpoint arrival times (ETAs), evaluates wind/rain/snow and truck load-weight rollover risks, and recommends the safest suitable corridor with transparent explanations.

---

## 1. Project Overview

Commercial trucks—especially high-profile trailers carrying heavy or unevenly distributed loads—face severe rollover and traction hazards in crosswinds, heavy rainfall, and winter storms. Shortest-distance routing ignores temporal weather changes along a multi-hour corridor.

**WeatherRoute** solves this by:
- Generating up to **3 alternative HGV truck routes** between origin and destination.
- Sampling route geometry every **10, 25, or 50 miles** and calculating each checkpoint's **estimated arrival time (ETA)**.
- Fetching the **hourly forecast closest to each checkpoint's ETA** (never static current weather).
- Applying deterministic **weather + truck load-weight risk rules** and **lexicographical safety ranking**.
- Visualizing corridors, checkpoints, an interpolated **weather risk heatmap**, and a **0–48 hour forecast explorer slider** on an interactive map.

---

## 2. Main Features

- **Route Planning Form**: Autocomplete origin/destination search, past-date validation, departure time picker, load weight (lbs) input with live override hints, and 10/25/50-mile checkpoint interval selection.
- **Multi-Route Comparison**: Side-by-side comparison cards, Recharts risk-mile breakdown bar chart, decision ranking table, and plain-English recommendation explanation.
- **Load-Weight Risk Overrides**: Automatically escalates wind risk when load weight exceeds 30,000 lbs (45–54 mph wind → No Travel) or 40,000 lbs (35–44 mph wind → Severe).
- **Interactive React Leaflet Map**: Origin/Destination markers, distinct route styles, directional indicators, clickable checkpoint markers with detailed weather popups, zoom/fit-to-route controls, and route visibility toggles.
- **Corridor Heatmap & 0–48h Forecast Slider**: Visualizes discrete checkpoint risk along the route with Play/Pause controls while keeping official route safety strictly anchored to truck ETA.
- **Honest Error & Demo Mode Handling**: Missing API keys or external outages never fabricate live data; a clearly labeled **Demo Mode** is available for local UI evaluation.
- **Responsive Design & Theme Toggle**: Optimized for desktop, laptop, tablet, and mobile viewports with light and dark themes.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide React, React Leaflet / Leaflet, Recharts, Axios |
| **Backend** | Python 3.12, Django 5.1, Django REST Framework, django-cors-headers, Requests, Whitenoise, Gunicorn |
| **Database** | SQLite (local development) / PostgreSQL via `DATABASE_URL` (production) |
| **Testing** | Pytest, pytest-django, Vitest, React Testing Library |
| **External APIs** | OpenRouteService (`driving-hgv`, Pelias Geocoding), Open-Meteo Forecast API, OpenStreetMap Tiles |

---

## 4. Application Architecture

```text
React + TypeScript (Vite)
  ├── RoutePlannerForm ──▶ GET /api/geocode/
  ├── Dashboard        ──▶ POST /api/routes/analyze/
  └── SystemStatusView ──▶ GET /api/health/
            │
            ▼
Django REST Framework Backend
  ├── routing/         (Validation, ORS HGV routing & geocoding, Demo Mode, DB audit log)
  ├── weather/         (Polyline Haversine checkpoint sampling, ETA interpolation, Open-Meteo batch + cache)
  ├── risk_engine/     (Pure wind/rain/snow + load-weight override rules, Voronoi mile attribution)
  └── recommendations/ (Safety gate + 4-tier lexicographical route ranking & explanation builder)
```

---

## 5. Folder Structure

```text
Weather-Aware Truck Routing/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── build.sh
│   ├── manage.py
│   ├── Procfile
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── config/              # Django settings, root URLs, WSGI/ASGI
│   ├── risk_engine/         # Thresholds, risk calculator, segment-mile summary, unit tests
│   ├── recommendations/     # Lexicographical recommendation engine & unit tests
│   ├── weather/             # Polyline checkpoint sampler, Open-Meteo client & unit tests
│   └── routing/             # DRF views, serializers, ORS client, Demo Mode, API tests
└── frontend/
    ├── index.html
    ├── netlify.toml
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vercel.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── components/      # Navbar, Form, Map, Heatmap, Slider, Cards, Table, Details, Status, About
        ├── pages/           # Dashboard.tsx
        ├── services/        # Axios API client
        ├── types/           # TypeScript interfaces
        └── utils/           # Risk formatting & color tokens
```

---

## 6. External APIs Used

1. **OpenRouteService / HeiGIT (ORS & Pelias)**:
   - `ORS_GEOCODE_BASE_URL` (`https://api.heigit.org/pelias/v1`): `/autocomplete` & `/search` for location lookup.
   - `ORS_BASE_URL` (`https://api.heigit.org/openrouteservice`): `/v2/directions/driving-hgv/geojson` for heavy-goods-vehicle routing and up to 3 alternative routes.
2. **Open-Meteo Forecast API**:
   - `/v1/forecast` for hourly `wind_speed_10m`, `precipitation`, and `snowfall` by latitude/longitude (up to 16 days, no API key required).
3. **OpenStreetMap**:
   - Standard map tile layer rendered via Leaflet.

---

## 7. API Key Setup

1. Create a free developer account at [OpenRouteService](https://openrouteservice.org/dev/#/signup) and generate an API key.
2. Copy `.env.example` to `.env` (in the project root or `backend/.env`):
   ```bash
   cp .env.example .env
   ```
3. Set `ORS_API_KEY=your_openrouteservice_api_key` inside `.env`.
4. **Open-Meteo** requires **no API key**.
5. If `ORS_API_KEY` is omitted, live requests return a clear configuration message and you can toggle **Demo Mode** in the UI for local testing.

---

## 8. Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DJANGO_SECRET_KEY` | Prod | Dev fallback | Django cryptographic signing key |
| `DJANGO_DEBUG` | No | `True` | Set `False` in production |
| `DJANGO_ALLOWED_HOSTS` | Prod | `localhost,127.0.0.1` | Comma-separated allowed hostnames |
| `DATABASE_URL` | No | SQLite (`db.sqlite3`) | PostgreSQL connection string for production |
| `CORS_ALLOWED_ORIGINS` | Prod | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `ORS_API_KEY` | Live mode | `""` | OpenRouteService API key |
| `ORS_BASE_URL` | No | `https://api.heigit.org/openrouteservice` | ORS directions API base URL |
| `ORS_GEOCODE_BASE_URL` | No | `https://api.heigit.org/pelias/v1` | Pelias geocoding API base URL |
| `ORS_TIMEOUT_SECONDS` | No | `20` | HTTP timeout for ORS requests |
| `OPEN_METEO_BASE_URL` | No | `https://api.open-meteo.com/v1/forecast` | Open-Meteo endpoint |
| `OPEN_METEO_TIMEOUT_SECONDS` | No | `15` | HTTP timeout for Open-Meteo requests |
| `CSRF_TRUSTED_ORIGINS` | Prod | `http://localhost:5173,http://127.0.0.1:5173` | Trusted HTTPS origins for CSRF |
| `JWT_ACCESS_TOKEN_MINUTES` | No | `15` | Short-lived access JWT lifetime |
| `JWT_REFRESH_TOKEN_DAYS` | No | `7` | Refresh JWT cookie lifetime |
| `JWT_COOKIE_SECURE` | Prod | `False` (`True` if `DEBUG=False`) | Send refresh cookie only over HTTPS |
| `JWT_COOKIE_SAMESITE` | Prod | `Lax` (`None` if `DEBUG=False`) | Cross-site cookie policy (`None` for Vercel+Render) |
| `VITE_API_BASE_URL` | Prod | `/api` | Backend `/api` URL used by the React frontend |

---

## 8A. Authentication, Guest Access & Database Architecture

### Guest Access (No Sign-In Required)
- Reviewers and guest dispatchers can access `/` and `/planner` immediately without creating an account, run both Live and Demo route analyses, inspect Leaflet maps/heatmaps/charts, use the 0–48h forecast timeline, and view checkpoint details.
- Clicking **Save Route** as a guest opens a non-destructive sign-in prompt while preserving the current route analysis on screen.

### JWT Authentication Architecture
- Uses **Django REST Framework Simple JWT** with `token_blacklist` rotation enabled.
- **Short-lived Access Tokens (15 min)** are stored strictly in React memory (`AuthContext` / Axios interceptor), never in `localStorage`.
- **Refresh Tokens (7 days)** are issued in scoped, **HttpOnly** cookies (`path=/api/auth/`), rotated on every `/api/auth/refresh/` request, and blacklisted upon rotation or `/api/auth/logout/`.
- Silent session restoration runs on initial page load via `POST /api/auth/refresh/`, and Axios queues/retries expired `401` responses transparently.

### Database Models
1. **`accounts.UserProfile`**: `OneToOneField` to Django `auth.User`, storing `full_name`, `preferred_load_weight`, `preferred_checkpoint_interval` (`10`/`25`/`50`), `theme_preference` (`light`/`dark`), `created_at`, and `updated_at`.
2. **`routing.RouteAnalysisRecord`**: Stores guest audit rows (`user=None`) and full authenticated route analysis snapshots (`user`, `origin_coordinates`, `destination_coordinates`, `recommended_route_id`, risk mileages, `analysis_result` JSON, and `analysis_request_id` for idempotent deduplication).
3. **`routing.SavedRoute`**: Links `user` + `analysis` with `UniqueConstraint(fields=["user", "analysis"])` and `title`.

### REST API Endpoints
- **Public**: `GET /api/health/`, `GET /api/geocode/`, `POST /api/routes/analyze/`
- **Authentication**: `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/refresh/`, `POST /api/auth/logout/`
- **Account (Authenticated)**: `GET/PATCH /api/auth/profile/`, `POST /api/auth/change-password/`
- **Saved Routes & History (Authenticated, User-Scoped)**:
  - `GET/POST /api/saved-routes/`, `GET/DELETE /api/saved-routes/{id}/`
  - `GET/DELETE /api/history/`, `GET/DELETE /api/history/{id}/`
  - `GET /api/dashboard/stats/`

### Security Controls
- Django built-in PBKDF2 password hashing and password strength validators.
- Case-insensitive unique email registration and generic `"Invalid email or password."` error responses.
- User-level authorization (`IsAuthenticated`) and strict database ownership checks (`user=request.user`) preventing cross-user read, bookmark, or delete access.
- DRF rate throttling on authentication (`20/minute`) and route analysis (`30/hour` guest, `120/hour` authenticated).

---

## 9. Backend Installation & Run Instructions

```bash
cd backend
python -m venv .venv

# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```

Verify backend health at `http://127.0.0.1:8000/api/health/`.

---

## 10. Frontend Installation & Run Instructions

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://127.0.0.1:8000` in development.

To create a production frontend bundle:
```bash
cd frontend
npm run build
```

---

## 11. Test Commands

### Backend Unit & API Integration Tests (Pytest)
```bash
cd backend
.venv\Scripts\python -m pytest -v
# Or on macOS/Linux:
# pytest -v
```

### Frontend Component & Validation Tests (Vitest)
```bash
cd frontend
npm test
```

---

## 12. Risk Calculation Methodology

### Individual Weather Thresholds

| Risk Level (Score) | Wind Speed | Rainfall Intensity | Snowfall Intensity |
|---|---|---|---|
| **Low (1)** | `< 25 mph` | `< 0.10 in/hr` | `< 0.5 in/hr` |
| **Moderate (2)** | `25 – 34 mph` (`25 <= w < 35`) | `0.10 to < 0.25 in/hr` | `0.5 to < 1.0 in/hr` |
| **High (3)** | `35 – 44 mph` (`35 <= w < 45`) | `0.25 to < 0.50 in/hr` | `1.0 to < 2.0 in/hr` |
| **Severe (4)** | `45 – 54 mph` (`45 <= w < 55`) | `0.50 to 1.00 in/hr` | `2.0 to 3.0 in/hr` |
| **No Travel (5)** | `>= 55 mph` | `> 1.00 in/hr` | `> 3.0 in/hr` |

### Truck Load-Weight Wind Overrides
- **Wind >= 55 mph**: **No Travel** for every truck load.
- **Wind 45–54 mph** & **Load > 30,000 lbs**: Escalated to **No Travel**.
- **Wind 35–44 mph** & **Load > 40,000 lbs**: Escalated to **Severe**.

### Segment Risk Mile Attribution
Checkpoints are sampled along cumulative polyline distance at `0, interval, 2*interval, ..., total_distance`. Each checkpoint owns a non-overlapping **midpoint Voronoi interval** from halfway to the previous checkpoint to halfway to the next checkpoint. This guarantees total attributed risk miles equal total route miles with zero double-counting.

---

## 13. Route Recommendation Methodology

1. **Safety Gate**: Any route with one or more **No Travel** checkpoints is excluded from safe recommendation whenever a route without No Travel conditions exists. If **all** routes have No Travel conditions, the system explicitly reports **No Safe Route Found** and marks every route unsafe.
2. **Lexicographical Ranking** (strictly ordered, never weighted):
   1. Fewest **Severe-risk miles**
   2. Fewest **High-risk miles**
   3. Lowest **average numeric risk score**
   4. Shortest **estimated travel duration**

---

## 14. Weather Forecast Limitations

- Open-Meteo provides hourly forecasts up to 16 days ahead; departures or arrivals outside that window are explicitly flagged as **Unknown / Unavailable** and never defaulted to Low risk.
- Corridor heatmap shading visualizes discrete forecast samples at checkpoints and is not a direct ground weather observation between checkpoints.
- OpenRouteService restricts alternative-route generation on longer corridors (typically >100 km on the public tier); when alternatives are unavailable, the application returns the primary HGV route with an explanatory notice.

---

## 15. Deployment Instructions

### Backend (Render)
1. Create a **Web Service** pointing to the `backend/` root directory.
2. Build Command: `./build.sh` (runs `pip install`, `collectstatic`, and `manage.py migrate`).
3. Start Command: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2`
4. Attach a Render **PostgreSQL** database and set `DATABASE_URL`.
5. Configure environment variables: `DJANGO_SECRET_KEY` (strong random key), `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `JWT_COOKIE_SECURE=True`, `JWT_COOKIE_SAMESITE=None`, and `ORS_API_KEY`.

### Frontend (Vercel or Netlify)
1. Deploy the `frontend/` directory (`vercel.json` and `netlify.toml` include SPA rewrites for React Router routes).
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Set `VITE_API_BASE_URL=https://your-backend-domain.onrender.com/api`.
4. Ensure `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` on Render match your exact Vercel/Netlify HTTPS domain so HttpOnly refresh cookies work across origins (`withCredentials: true`).

---

## 16. Screenshots

Add captured application screenshots under `docs/screenshots/` and reference them here:

```markdown
![Dashboard Route Comparison](docs/screenshots/dashboard-comparison.png)
![Interactive Weather Corridor Map](docs/screenshots/corridor-map.png)
![Mobile Responsive View](docs/screenshots/mobile-view.png)
```

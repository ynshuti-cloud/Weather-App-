# SkyCue Weather Dashboard

SkyCue is a practical weather dashboard. A user searches for a city and receives its current conditions plus a five-day forecast. The forecast can be sorted by date, warmest day, or highest chance of rain, which makes planning travel, outdoor events, and daily clothing easier.

**Live site:** `ADD_LOAD_BALANCER_URL_HERE`  
**Demo video (≤2 minutes):** `ADD_PUBLIC_VIDEO_URL_HERE`  
**Repository:** `ADD_GITHUB_REPOSITORY_URL_HERE`

> Replace the three placeholders above before submission. Do not submit a private repository or a video that requires sign-in.

## Features and rubric mapping

- Uses the external Open-Meteo Geocoding API to turn a city into coordinates and its Forecast API for current and five-day weather data.
- Presents a responsive, keyboard-friendly interface with clear current measurements, daily high/low, rain chance, and UV index.
- Lets users search cities and sort forecast cards by date, temperature, or rain probability.
- Validates city input on the server; shows friendly messages for bad input, unknown places, timeouts, and upstream API failures.
- Caches recent searches for ten minutes, reducing repeated API calls and improving response time.
- Provides `/health` for deployment health checks and `X-Served-By` on every response to demonstrate which node served a request. `X-Cache` shows whether a response was cached.

## APIs and credits

This project uses [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) and [Open-Meteo Forecast API](https://open-meteo.com/en/docs), provided by Open-Meteo. Open-Meteo does not require an API key for this use case. Review its documentation and attribution/licensing terms before deploying. The frontend uses only the browser platform; the backend uses Express and dotenv.

The app calls Open-Meteo over HTTPS. A small compatibility retry exists only for a TLS-certificate failure on a local/managed computer: it retries the keyless public-data request over HTTP and prints a warning. Repair the machine's certificate trust store before production deployment so that only HTTPS is used.

## Run locally

Prerequisite: Node.js 18 or later.

```bash
git clone YOUR_REPOSITORY_URL
cd weather-app
npm install
copy .env.example .env
npm start
```

Open `http://localhost:3000`. On macOS/Linux use `cp .env.example .env` instead of `copy`. To run automated checks:

```bash
npm test
```

`.env` is intentionally ignored by Git. The application currently needs no external secret; set `PORT=3000` (or your preferred port) in `.env`. Never commit real credentials. Although the assignment brief requests keys in a comment, publishing credentials is unsafe and contradicts the security requirement. Provide any required temporary credentials privately to the instructor, or use a keyless API such as this one.

## Deploy to Web01 and Web02

The same release must run on each application server. Substitute the correct repository URL and keep the branch/revision identical.

1. On each server, install Node.js 18+, nginx, and git; allow HTTP (port 80) from LB01.
2. Clone the project, install production dependencies, and create its local environment file:

   ```bash
   git clone YOUR_REPOSITORY_URL /var/www/skycue
   cd /var/www/skycue
   npm ci --omit=dev
   cp .env.example .env
   ```

3. Run the app as a managed service. Example systemd unit `/etc/systemd/system/skycue.service`:

   ```ini
   [Unit]
   Description=SkyCue Weather Dashboard
   After=network.target

   [Service]
   Type=simple
   WorkingDirectory=/var/www/skycue
   Environment=NODE_ENV=production
   Environment=PORT=3000
   ExecStart=/usr/bin/node server.js
   Restart=always
   RestartSec=5
   User=www-data

   [Install]
   WantedBy=multi-user.target
   ```

   Then run `sudo systemctl daemon-reload && sudo systemctl enable --now skycue` and check `curl http://127.0.0.1:3000/health`.

4. Copy [`deploy/skycue.conf`](deploy/skycue.conf) to `/etc/nginx/sites-available/skycue`, enable it, then validate and reload: `sudo nginx -t && sudo systemctl reload nginx`. Confirm `curl -I http://localhost/health` returns `X-Served-By`.

## Configure LB01

1. Install nginx and ensure LB01 can reach ports 80 on both Web01 and Web02.
2. In [`deploy/load-balancer.conf`](deploy/load-balancer.conf), replace `WEB01_PRIVATE_IP` and `WEB02_PRIVATE_IP` with the assigned private addresses. Copy it to `/etc/nginx/conf.d/skycue-upstream.conf`.
3. Run `sudo nginx -t && sudo systemctl enable --now nginx`.
4. Visit `http://LB01_ADDRESS/` from a browser. Only this address should be shared as the deployed site link.

The `least_conn` upstream policy distributes new requests to the less-busy healthy node. Nginx marks a node unavailable after repeated failures, so traffic continues to the other node if one fails. For a production HTTPS deployment, terminate TLS on LB01 and redirect HTTP to HTTPS.

## Test evidence for the submission

Run the following from a machine that can reach LB01. The application header proves traffic reaches different servers (repeat the request; fresh connections may alternate):

```bash
curl -i http://LB01_ADDRESS/health
curl -i "http://LB01_ADDRESS/api/weather?city=Kigali"
curl -i "http://LB01_ADDRESS/api/weather?city=Nairobi"
```

Capture results showing `X-Served-By` as each hostname. Also test a bad request (`?city=12`), an unknown city, a successful city search, each sort choice, and stop one application service temporarily to show the other node remains available. Restart it immediately after the test. Run `npm test` before deploying.

## Short demo-video script (under two minutes)

1. **0:00–0:15** — Introduce SkyCue and say it uses Open-Meteo to provide current and five-day weather for planning.
2. **0:15–0:45** — Run the app locally, search “Kigali,” point out the current conditions and forecast cards, then change the sort menu.
3. **0:45–1:05** — Search an invalid city/input and show the friendly error message.
4. **1:05–1:30** — Open the LB01 URL, repeat a search, and show `X-Served-By` in browser developer tools or a terminal `curl -i` response.
5. **1:30–1:50** — Refresh/retry to demonstrate Web01 and Web02 headers, or show the fallback test with one node stopped.
6. **1:50–2:00** — Show this README, the GitHub repository, and the deployed URL.

## Development notes and challenges

The main challenge was converting a human-entered city into reliable forecast coordinates and dealing gracefully with API/network failures. The server resolves the city with Open-Meteo’s geocoding endpoint, URL-encodes the user input, applies an eight-second timeout, validates input before sending it upstream, and caches successful results. This keeps the interface simple while making failures understandable rather than exposing raw upstream errors.


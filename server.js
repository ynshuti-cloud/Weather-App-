import 'dotenv/config';
import express from 'express';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const app = express();
const PORT = process.env.PORT || 3000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const cache = new Map();


app.use((req, res, next) => {
  res.setHeader('X-Served-By', os.hostname());
  next();
});

app.use(express.static('public'));

async function getJSON(url) {
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch (error) {
   
    if (url.startsWith('https://') && /certificate|ssl|tls/i.test(String(error.cause?.message || error.message))) {
      console.warn('HTTPS certificate verification failed; retrying keyless Open-Meteo request over HTTP. Repair the local trust store for production.');
      response = await fetch(url.replace(/^https:/, 'http:'), { signal: AbortSignal.timeout(8000) });
    } else {
      throw error;
    }
  }
  if (!response.ok) throw new Error(`Upstream responded ${response.status}`);
  return response.json();
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', server: os.hostname() });
});

app.get('/api/weather', async (req, res) => {
  const city = String(req.query.city ?? '').trim();

  
  if (!/^[\p{L}\s.'-]{2,60}$/u.test(city)) {
    return res.status(400).json({ error: 'Enter a valid city name (letters only, 2-60 characters).' });
  }

  const key = city.toLocaleLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(hit.data);
  }

  try {
    const geo = await getJSON(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
    );
    if (!geo.results?.length) {
      return res.status(404).json({ error: `No place found called "${city}".` });
    }

    const { name, country, latitude, longitude } = geo.results[0];
    const params = new URLSearchParams({
      latitude,
      longitude,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset',
      timezone: 'auto',
      forecast_days: '5'
    });
    const wx = await getJSON(`https://api.open-meteo.com/v1/forecast?${params}`);

    const data = {
      place: { name, country, latitude, longitude },
      current: wx.current,
      daily: wx.daily
    };

    
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(key, { at: Date.now(), data });
    res.setHeader('X-Cache', 'MISS');
    res.json(data);
  } catch (err) {
    console.error('Weather fetch failed:', err.message);
    res.status(502).json({ error: 'Weather service is unavailable right now. Please try again shortly.' });
  }
});

export { app };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = app.listen(PORT, () => {
    console.log(`SkyCue running on http://localhost:${PORT}`);
  });

  server.ref();
  server.on('error', error => {
    console.error('Could not start SkyCue:', error.message);
    process.exitCode = 1;
  });
}


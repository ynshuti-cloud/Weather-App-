const form = document.querySelector('#search-form');
const cityInput = document.querySelector('#city');
const status = document.querySelector('#status');
const weatherSection = document.querySelector('#weather');
const forecast = document.querySelector('#forecast');
const sortSelect = document.querySelector('#sort');
let weatherData;

const weatherLabels = {
  0: 'Clear sky', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Foggy', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
  80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm'
};

const labelFor = (code) => weatherLabels[code] ?? 'Unknown conditions';
const dayName = (date) => new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00`));
const escapeHTML = (value) => String(value).replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);

function renderForecast() {
  const { daily } = weatherData;
  const days = daily.time.map((date, index) => ({ date, index }));
  if (sortSelect.value === 'warm') days.sort((a, b) => daily.temperature_2m_max[b.index] - daily.temperature_2m_max[a.index]);
  if (sortSelect.value === 'rain') days.sort((a, b) => daily.precipitation_probability_max[b.index] - daily.precipitation_probability_max[a.index]);
  forecast.innerHTML = days.map(({ date, index }) => `
    <article class="day-card">
      <h3>${dayName(date)}</h3>
      <p class="condition">${escapeHTML(labelFor(daily.weather_code[index]))}</p>
      <p class="high-low"><strong>${Math.round(daily.temperature_2m_max[index])}°</strong> / ${Math.round(daily.temperature_2m_min[index])}°</p>
      <p>Rain chance: ${daily.precipitation_probability_max[index] ?? 0}%</p>
      <p>UV index: ${daily.uv_index_max[index] ?? '—'}</p>
    </article>`).join('');
}

function render(data) {
  weatherData = data;
  const { place, current } = data;
  document.querySelector('#location').textContent = `${place.name}, ${place.country}`;
  document.querySelector('#condition').textContent = labelFor(current.weather_code);
  document.querySelector('#updated').textContent = `Observed ${current.time.replace('T', ' ')}`;
  document.querySelector('#temperature').textContent = Math.round(current.temperature_2m);
  document.querySelector('#feels').textContent = `${Math.round(current.apparent_temperature)}°C`;
  document.querySelector('#humidity').textContent = `${current.relative_humidity_2m}%`;
  document.querySelector('#wind').textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  weatherSection.hidden = false;
  renderForecast();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (city.length < 2) { status.textContent = 'Please enter at least two letters.'; return; }
  status.textContent = 'Finding weather…';
  weatherSection.hidden = true;
  try {
    const response = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to load weather.');
    render(data);
    status.textContent = response.headers.get('X-Cache') === 'HIT' ? 'Loaded from the recent-search cache.' : 'Forecast updated.';
  } catch (error) {
    status.textContent = error.message || 'Something went wrong. Please try again.';
  }
});
sortSelect.addEventListener('change', () => weatherData && renderForecast());

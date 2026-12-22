/* 🌤 The weather as short, plain sentences (Eric 2026-12-22). One file for every copy; it never speaks and saves nothing.
     Forecast.lines(place, items)  -> Promise of [{k, text}], always in the same order
     Forecast.words(data, air, items, us, mph) -> the same from data already here
   place = {lat, lon, us, cc}; items = the names in Forecast.ITEMS to include (nothing = all of them).
   From Open-Meteo.com: free, no account. Only the town's position is sent. */
const Forecast = (() => {
  const ITEMS = [['temp', 'Temperature'], ['sky', 'Sky'], ['rain', 'Rain or snow'], ['wind', 'Wind'], ['humid', 'Humidity'], ['tonight', "Tonight's low"], ['air', 'Air quality'], ['tomorrow', 'Tomorrow'], ['days', 'The days after']];
  const num = x => typeof x === 'number' && isFinite(x), deg = x => { const n = Math.round(x) || 0; return n < 0 ? 'minus ' + -n : String(n); };
  const LOOKS = c => c === 0 ? 'sunny' : c <= 2 ? 'partly sunny' : c === 3 ? 'cloudy' : c <= 48 ? 'foggy' : c <= 57 ? 'a little drizzly' : c <= 67 ? 'rainy' : c <= 77 ? 'snowy' : c <= 82 ? 'rainy at times' : c <= 86 ? 'snowy at times' : 'stormy';
  const NIGHT = c => c === 0 ? 'clear' : c <= 2 ? 'partly cloudy' : LOOKS(c), wet = c => c >= 51, snow = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
  const PIC = (c, dark) => c === 0 ? (dark ? '🌙' : '☀️') : c <= 2 ? (dark ? '☁️' : '🌤️') : c <= 3 ? '☁️' : c <= 48 ? '🌫️' : snow(c) ? '🌨️' : c >= 95 ? '⛈️' : '🌧️';
  // Times are the town's own ("2026-12-22T16:00"), so they are read as text and never turned into this device's time zone.
  const hr = t => +t.slice(11, 13), clock = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : (h % 12) + (h < 12 ? ' AM' : ' PM');
  const weekday = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-US', {weekday: 'long'}); };

  function rain(j) { const c = j.current, h = j.hourly, now = c.time.slice(0, 13), today = c.time.slice(0, 10), late = hr(c.time) >= 18, when = late ? 'tonight' : 'today';
    const l = h.time.map((t, i) => ({t, p: h.precipitation_probability[i], c: h.weather_code[i]})).filter(x => x.t.slice(0, 13) >= now && x.t.slice(0, 10) === today && num(x.p));
    if (wet(c.weather_code)) { const w = snow(c.weather_code) ? 'snowing' : 'raining', end = l.slice(1).find(x => x.p < 30 && !wet(x.c)); return `It is ${w} now.` + (end ? ` It may stop around ${clock(hr(end.t))}.` : ''); }
    if (!l.length) return ''; const top = Math.max(...l.map(x => x.p)), at = l.find(x => x.p >= (top >= 50 ? 50 : top)), w = snow(at.c) ? 'snow' : 'rain', soon = at === l[0] ? 'soon' : 'around ' + clock(hr(at.t));
    return top >= 50 ? `${w === 'snow' ? 'Snow' : 'Rain'} is likely ${soon}.` : top >= 20 ? `There is a small chance of ${w} ${soon}.` : `No rain is expected ${when}.`; }
  function wind(v, mph) { const m = mph ? v : v / 1.609, n = Math.round(v), u = mph ? 'miles an hour' : 'kilometers an hour'; if (n < 2) return 'There is no wind.';
    return `${m < 8 ? 'The wind is light' : m < 16 ? 'There is a gentle breeze' : m < 25 ? 'It is breezy' : m < 39 ? 'It is windy' : 'It is very windy'}, ${n} ${u}.`; }
  // Tonight = from 6 in the evening (or now, if later) until 6 in the morning. After midnight it is what is left of this night.
  function low(j) { const now = j.current.time.slice(0, 13), days = j.daily.time, early = hr(j.current.time) < 6, from = early ? now : days[0] + 'T18', to = (early ? days[0] : days[1]) + 'T06';
    const l = j.hourly.time.map((t, i) => [t.slice(0, 13), j.hourly.temperature_2m[i]]).filter(x => x[0] >= from && x[0] >= now && x[0] <= to && num(x[1])); return l.length ? Math.min(...l.map(x => x[1])) : NaN; }
  const airWord = a => a <= 50 ? 'The air is clean.' : a <= 100 ? 'The air is okay.' : a <= 150 ? 'The air is a little smoky or dusty. It is better not to run around outside for long.' : 'The air is not good today. It is better to stay inside.';

  function words(j, air, items, us, mph) { const on = k => !items || items.includes(k), out = [], add = (k, t) => { if (t) out.push({k, text: t}); }, c = j.current, d = j.daily, dark = c.is_day === 0;
    // one missing number leaves out its own sentence, never the rest
    const part = (k, f) => { if (on(k)) try { add(k, f()); } catch (e) { /* not in today's data */ } };
    part('temp', () => num(c.temperature_2m) ? `It is ${deg(c.temperature_2m)} degrees now.` + (num(d.temperature_2m_max[0]) && hr(c.time) < 17 ? ` It will go up to ${deg(Math.max(c.temperature_2m, d.temperature_2m_max[0]))} today.` : '') : '');
    part('sky', () => num(c.weather_code) ? `It is ${(dark ? NIGHT : LOOKS)(c.weather_code)} outside.` : '');
    part('rain', () => rain(j));
    part('wind', () => num(c.wind_speed_10m) ? wind(c.wind_speed_10m, mph) : '');
    part('humid', () => { const h = c.relative_humidity_2m; return num(h) ? `The air feels ${h < 30 ? 'dry' : h < 65 ? 'comfortable' : 'damp'}. Humidity is ${Math.round(h)} percent.` : ''; });
    part('tonight', () => { const n = low(j); return num(n) ? `Tonight it goes down to ${deg(n)}.` : ''; });
    part('air', () => num(air) ? airWord(air) : '');
    const ahead = i => num(d.weather_code[i]) && num(d.temperature_2m_max[i]) ? ` will be ${LOOKS(d.weather_code[i])}, ${deg(d.temperature_2m_max[i])} degrees.` : '';
    part('tomorrow', () => ahead(1) && 'Tomorrow' + ahead(1));
    if (on('days')) [2, 3, 4].forEach(i => part('days', () => ahead(i) && weekday(d.time[i]) + ahead(i)));
    return out; }

  async function getJ(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, {signal: c.signal}); if (!r.ok) throw new Error(String(r.status)); return await r.json(); } finally { clearTimeout(t); } }
  async function load(p, items) { const us = p.us === undefined ? /-US$/.test(navigator.language) : p.us, mph = us || p.cc === 'gb', at = `latitude=${p.lat}&longitude=${p.lon}&timezone=auto`;
    const [j, a] = await Promise.all([getJ(`https://api.open-meteo.com/v1/forecast?${at}&forecast_days=5&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max` + (us ? '&temperature_unit=fahrenheit' : '') + (mph ? '&wind_speed_unit=mph' : '')),
      !items || items.includes('air') ? getJ(`https://air-quality-api.open-meteo.com/v1/air-quality?${at}&current=us_aqi`).then(x => x.current.us_aqi).catch(() => null) : null]);
    if (!j || !j.current || !j.current.time || !j.hourly || !j.daily) throw new Error('no weather'); return {lines: words(j, a, items, us, mph), pic: PIC(j.current.weather_code, j.current.is_day === 0)}; }
  return {ITEMS, load, words, lines: async (p, items) => (await load(p, items)).lines};
})();
// ===== end of 🌤 forecast =====

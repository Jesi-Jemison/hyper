import { bulletJournal } from './bullet-journal.mjs';

function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export async function elsewhereJourneys(body, send, respond, user) {
  if (body.userId !== user.sub) {
    return respond({error:'The active Jesicat account changed. Refresh before continuing.'}, 409);
  }
  if (body.action === 'weather-history') {
    const {date, latitude, longitude} = body;
    if (!validDay(date) || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      return respond({error:'Choose a valid date and location.'}, 400);
    }
    const window = 0.3;
    const params = new URLSearchParams({
      select: 'city,latitude,longitude,temperature_2m_mean,precipitation_sum,source',
      weather_date: 'eq.' + date,
      and: '(latitude.gte.' + (latitude-window) + ',latitude.lte.' + (latitude+window) +
        ',longitude.gte.' + (longitude-window) + ',longitude.lte.' + (longitude+window) + ')',
      limit: '100',
    });
    const response = await send('/rest/v1/in_stereo_weather_daily?' + params);
    if (!response.ok) return respond({error:'The shared weather cache is unavailable.'}, 502);
    const rows = await response.json();
    const distance = (row) => Math.hypot(111 * (row.latitude-latitude),
      111 * Math.cos(latitude*Math.PI/180) * (row.longitude-longitude));
    const row = rows.filter(r => distance(r) <= 25 &&
      (Number.isFinite(r.temperature_2m_mean) || Number.isFinite(r.precipitation_sum)))
      .sort((a,b) => distance(a)-distance(b))[0];
    if (!row) return respond({weather:null});
    return respond({weather:[
      row.city || 'Nearby weather', 'cached daily data', date,
      Number.isFinite(row.temperature_2m_mean) ? row.temperature_2m_mean + ' °C mean' : '',
      Number.isFinite(row.precipitation_sum) ? row.precipitation_sum + ' mm rain' : '',
      row.source,
    ].filter(Boolean).join(' · ')});
  }

  const item = body.item;
  if (!item || !/^[\w-]{1,80}:(plan|visit-[\w-]{1,80})$/.test(item.id) ||
      !validDay(item.date) || !['visit','plan'].includes(item.kind) ||
      typeof item.title !== 'string' || !item.title.trim() || item.title.length > 300 ||
      typeof item.area !== 'string' || item.area.length > 300 ||
      typeof item.notes !== 'string' || item.notes.length > 5000 ||
      typeof item.zone !== 'string' || item.zone.length > 80) {
    return respond({error:'The visit details are invalid.'}, 400);
  }
  try { new Intl.DateTimeFormat('en-AU', {timeZone:item.zone}); }
  catch { return respond({error:'The visit time zone is invalid.'}, 400); }
  const record = {
    id:'elsewhere-' + item.id, kind:'event', title:item.title,
    date:item.date, timezone:item.zone, venue:item.area, category:'Personal',
    repeat:'Never', notes:item.notes, linkedSource:'elsewhere',
    visitKind:item.kind,
  };
  return bulletJournal({method:'POST'}, null, send, respond, user.sub, record);
}

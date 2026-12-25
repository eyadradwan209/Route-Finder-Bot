// Only match an Atlas route when its flight number and both airports agree.
const normalize = value => String(value ?? '').toUpperCase().replace(/\s+/g, '');
function routeKey(route) {
  const flight = normalize(route.flightNumber ?? route.flightNum ?? route.routeNumber);
  const origin = normalize(route.origin ?? route.depICAO);
  const destination = normalize(route.destination ?? route.arrICAO);
  return flight && origin && destination ? `${flight}|${origin}|${destination}` : '';
}
function indexAtlasRoutes(routes) {
  const index = {};
  for (const route of routes) {
    if (route.active === false) continue;
    const key = routeKey(route);
    const id = route.id ?? route.ID ?? route.routeID;
    if (!key || !/^\d+$/.test(String(id))) continue;
    const aircraft = [...new Set((Array.isArray(route.Aircraft) ? route.Aircraft : [])
      .filter(a => a && a.inactive !== true && a.livery && typeof a.livery.aircraftName === 'string')
      .map(a => [a.livery.liveryName, a.livery.aircraftName].filter(v => typeof v === 'string' && v.trim()).join(' ')))];
    if (Object.hasOwn(index, key) && index[key]?.id !== String(id)) index[key] = null;
    else if (!Object.hasOwn(index, key)) index[key] = { id: String(id), aircraft };
  }
  return index;
}
function pirepUrl(route, index) {
  const id = index[routeKey(route)]?.id;
  return id ? `https://atlas.va-center.com/va/c6084390-4caf-4579-88ee-2d51a50e4716/newPIREP?routeID=${encodeURIComponent(id)}` : null;
}
function withAtlasAircraft(route, index) {
  const aircraft = index[routeKey(route)]?.aircraft;
  if (!aircraft?.length) return route;
  // Keep the chosen variant when Atlas explicitly has it; otherwise show the
  // available Atlas variants so the board does not invent an assignment.
  const requested = normalize(route.aircraft).replace(/[^A-Z0-9]/g, '');
  const matching = requested && aircraft.find(value => normalize(value).replace(/[^A-Z0-9]/g, '') === requested);
  const available = aircraft.slice(0, 3).join(' / ') + (aircraft.length > 3 ? ` (+${aircraft.length - 3} more on Atlas)` : '');
  return { ...route, aircraft: matching || available };
}
function durationMinutes(value) {
  const m = String(value ?? '').match(/^(\d+):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : Infinity;
}
function dateRange(start, days = 7) {
  return Array.from({length: days}, (_, i) => new Date(Date.parse(`${start}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));
}

function mondayOf(date) {
  const value = new Date(`${date}T00:00:00Z`);
  const offset = (value.getUTCDay() + 6) % 7;
  return new Date(value.getTime() - offset * 86400000).toISOString().slice(0, 10);
}
function weeklyEmbeds(days, operationalDate) {
  const embeds = [];
  for (const day of days) {
    const label = new Date(`${day.date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
    const entries = day.routes.map(route => {
      const city = (name, flag, code) => `${name ? name + ' ' : ''}${flag ? flag + ' ' : ''}(${code})`;
      const direction = `${city(route.originCity, route.originFlag, route.origin)} → ${city(route.destinationCity, route.destinationFlag, route.destination)}`;
      return `✈️ **${route.flightNumber || 'Flight'}**  ·  ${direction}\n> ${route.aircraft || 'Aircraft TBA'}  •  ${route.duration || 'Time TBA'}`;
    });
    if (!entries.length) entries.push(day.date < operationalDate ? '*No saved routes for this day.*' : '*No routes scheduled yet.*');
    let description = '';
    let continued = false;
    for (const entry of entries) {
      if (entry.length > 3500) throw new Error('A route is too long for the weekly board.');
      if (description && description.length + entry.length + 2 > 3500) {
        embeds.push({ title: `${day.date === operationalDate ? '📍' : '📅'} ${label}${day.date === operationalDate ? ' · TODAY' : ''}${continued ? ' · continued' : ''}`, description, color: day.date === operationalDate ? 0x1cb6c2 : 0x158995 });
        description = '';
        continued = true;
      }
      description += (description ? '\n\n' : '') + entry;
    }
    embeds.push({ title: `${day.date === operationalDate ? '📍' : '📅'} ${label}${day.date === operationalDate ? ' · TODAY' : ''}${continued ? ' · continued' : ''}`, description, color: day.date === operationalDate ? 0x1cb6c2 : 0x158995 });
  }
  return embeds;
}
function paginateEmbeds(embeds) {
  const pages = [[]];
  let size = 0;
  for (const embed of embeds) {
    const length = embed.title.length + embed.description.length;
    if (pages[pages.length - 1].length >= 10 || size + length > 5600) { pages.push([]); size = 0; }
    pages[pages.length - 1].push(embed);
    size += length;
  }
  return pages;
}

module.exports = { routeKey, indexAtlasRoutes, pirepUrl, withAtlasAircraft, durationMinutes, dateRange, mondayOf, weeklyEmbeds, paginateEmbeds };

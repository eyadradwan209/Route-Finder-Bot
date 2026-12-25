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

function dailyEmbeds(day, lines) {
  const pages = [];
  let description = '';
  for (const line of lines) {
    // Leave room for expanded custom emoji markup and the NOTAM footer.
    if (line.length > 3000) throw new Error('A route is too long to post to Discord.');
    if (description && description.length + line.length + 2 > 3200) {
      pages.push({ title: day + (pages.length ? ' (continued)' : ''), description, color: 0x158995 });
      description = '';
    }
    description += (description ? '\n\n' : '') + line;
  }
  description += '\n\n📌 NOTAMs are pinned to the channel';
  pages.push({ title: day + (pages.length ? ' (continued)' : ''), description, color: 0x158995 });
  return pages;
}

module.exports = { routeKey, indexAtlasRoutes, pirepUrl, withAtlasAircraft, durationMinutes, dateRange, dailyEmbeds };

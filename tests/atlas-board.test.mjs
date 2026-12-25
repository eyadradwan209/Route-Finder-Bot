import test from 'node:test';
import assert from 'node:assert/strict';
import atlasBoard from '../lib/atlas-board/index.cjs';
const { routeKey, indexAtlasRoutes, pirepUrl, withAtlasAircraft, durationMinutes, dateRange } = atlasBoard;

test('matches only flight number, departure and arrival', () => {
  const index = indexAtlasRoutes([{ id: 270251, routeNumber: 'AC 178', depICAO: 'cyeg', arrICAO: 'CYYZ' }]);
  assert.match(pirepUrl({ flightNumber: 'AC178', origin: 'CYEG', destination: 'CYYZ' }, index), /routeID=270251$/);
  assert.equal(pirepUrl({ flightNumber: 'AC178', origin: 'CYYZ', destination: 'CYEG' }, index), null);
  assert.equal(routeKey({ flightNumber: 'AC178', origin: 'CYEG' }), '');
});

test('does not link ambiguous Atlas records', () => {
  const index = indexAtlasRoutes([{ id: 1, flightNum: 'XY1', depICAO: 'A', arrICAO: 'B' }, { id: 2, flightNum: 'XY1', depICAO: 'A', arrICAO: 'B' }]);
  assert.equal(pirepUrl({ flightNumber: 'XY1', origin: 'A', destination: 'B' }, index), null);
});

test('sorts duration values and creates a UTC date range across months', () => {
  assert.equal(durationMinutes('14:35'), 875);
  assert.equal(durationMinutes('unknown'), Infinity);
  assert.deepEqual(dateRange('2026-12-30', 4), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

 test('uses active Atlas aircraft and liveries for matched routes', () => {
  const index = indexAtlasRoutes([{ id: 5, routeNumber: 'MS123', depICAO: 'HECA', arrICAO: 'EGLL', active: true, Aircraft: [{ inactive: false, livery: { liveryName: 'EgyptAir', aircraftName: 'Boeing 787-9' } }] }, { id: 6, routeNumber: 'OLD1', depICAO: 'HECA', arrICAO: 'EGLL', active: false }]);
  const route = { flightNumber: 'MS123', origin: 'HECA', destination: 'EGLL', aircraft: 'Generic' };
  assert.equal(withAtlasAircraft(route, index).aircraft, 'EgyptAir Boeing 787-9');
  assert.equal(pirepUrl({ ...route, flightNumber: 'OLD1' }, index), null);
});

test('starts the board on Monday, including Sunday at week boundaries', () => {
  const { mondayOf } = atlasBoard;
  assert.equal(mondayOf('2026-12-27'), '2026-12-21');
  assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(mondayOf('2027-01-01'), '2026-12-28');
});

test('formats all seven days with a highlighted today and no ping', () => {
  const { weeklyEmbeds, paginateEmbeds } = atlasBoard;
  const dates = dateRange('2026-12-21');
  const days = dates.map(date => ({ date, routes: [] }));
  days[0].routes = [{ flightNumber: 'MS123', origin: 'HECA', destination: 'EGLL', aircraft: 'EgyptAir 787-9', duration: '5:30' }];
  const embeds = weeklyEmbeds(days, dates[0]);
  assert.equal(embeds.length, 7);
  assert.match(embeds[0].title, /Monday.*TODAY/);
  assert.match(embeds[0].description, /MS123/);
  assert.equal(paginateEmbeds(embeds).flat().length, 7);
});

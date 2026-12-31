const { test } = require('node:test');
const assert = require('node:assert/strict');
const { findPossibleFlights } = require('../lib/pirep-review/index.cjs');
const report = { depICAO: 'HECA', arrICAO: 'OKKK', date: '2027-01-08T00:00:00Z' };
const flight = { originAirport: 'HECA', destinationAirport: 'OKKK', created: '2027-01-08T19:00:00Z' };
test('matches the same route and UTC flight-start date', () => assert.equal(findPossibleFlights(report, [flight]).length, 1));
test('rejects reverse routes and other dates', () => assert.equal(findPossibleFlights(report, [{ ...flight, originAirport: 'OKKK', destinationAirport: 'HECA' }, { ...flight, created: '2027-01-09T00:00:00Z' }]).length, 0));
test('does not claim a match when report information is missing', () => assert.equal(findPossibleFlights({ ...report, depICAO: null }, [flight]), null));

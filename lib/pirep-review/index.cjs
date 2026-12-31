// Match only the details the two systems actually provide. A match is a lead,
// not proof that a report is accurate or that the supplied pilot ID is theirs.
function findPossibleFlights(report, flights) {
  const origin = String(report.depICAO || report.departureICAO || report.origin || '').toUpperCase();
  const destination = String(report.arrICAO || report.arrivalICAO || report.destination || '').toUpperCase();
  const date = String(report.date || report.flightDate || '').slice(0, 10);
  if (!/^[A-Z0-9]{4}$/.test(origin) || !/^[A-Z0-9]{4}$/.test(destination) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return flights.filter(f => String(f.originAirport || '').toUpperCase() === origin && String(f.destinationAirport || '').toUpperCase() === destination && String(f.created || '').slice(0, 10) === date);
}
module.exports = { findPossibleFlights };

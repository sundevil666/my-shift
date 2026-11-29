import { addMinutes, shiftDateTime } from './schedule';

export function journeyTimes(
  date: Date,
  shiftStart: string,
  departure: string,
  walk: number,
  buffer: number,
) {
  const shift = shiftDateTime(date, shiftStart);
  const bus = shiftDateTime(date, departure);
  if (bus > shift) bus.setDate(bus.getDate() - 1);
  return { bus, leave: addMinutes(bus, -walk - buffer) };
}

export function stopSearch(name: string, routeName: string) {
  // Line 1 stops omit their city in the source timetable.
  const city = /Linka č\.?\s*1[ /A-E(]/i.test(routeName) ? ', Nitra' : '';
  return `${name}${city}, Slovakia`;
}

export function googleStopUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

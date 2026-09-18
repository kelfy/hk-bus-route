import type { Route, Stop } from './models';
export type SearchResult = { kind: 'route'; id: string; route: Route } | { kind: 'stop'; id: string; stop: Stop };
interface Entry { result: SearchResult; code: string; names: string[]; searchable: string }
export interface SearchIndex { readonly entries: readonly Entry[] }
function normalise(value: string): string { return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' '); }
/** Build once when a validated static snapshot changes; querying performs no I/O. */
export function createSearchIndex(routes: readonly Route[], stops: readonly Stop[]): SearchIndex {
  return { entries: [
    ...routes.map(route => ({ result: { kind: 'route' as const, id: route.id, route }, code: normalise(route.code), names: [route.origin.tc, route.origin.sc, route.origin.en, route.destination.tc, route.destination.sc, route.destination.en].map(normalise), searchable: normalise([route.code, ...Object.values(route.origin), ...Object.values(route.destination)].join(' ')) })),
    ...stops.map(stop => ({ result: { kind: 'stop' as const, id: stop.id, stop }, code: '', names: Object.values(stop.name).map(normalise), searchable: normalise(Object.values(stop.name).join(' ')) })),
  ] };
}
export function search(query: string, index: SearchIndex, limit = 30): SearchResult[] {
  const text = normalise(query);
  if (!text || !Number.isFinite(limit) || limit <= 0) return [];
  const tokens = text.split(' ');
  return index.entries.filter(entry => tokens.every(token => entry.searchable.includes(token))).map((entry, position) => ({
    entry, position, rank: entry.code === text ? 0 : entry.code.startsWith(text) ? 1 : entry.code.includes(text) ? 2 : entry.result.kind === 'stop' ? (entry.names.some(name => name === text) ? 3 : entry.names.some(name => name.startsWith(text)) ? 4 : 5) : 6,
  })).sort((a, b) => a.rank - b.rank || a.position - b.position).slice(0, Math.floor(limit)).map(item => item.entry.result);
}

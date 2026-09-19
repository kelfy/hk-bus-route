import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const flow = readFileSync(new URL('.maestro/fixture-route.yaml', root), 'utf8');
const sources = ['src/features/home/HomeScreen.tsx', 'src/features/search/SearchScreen.tsx', 'src/features/routes/RouteDetailScreen.tsx', 'src/features/stop/StopDetailScreen.tsx'].map(path => readFileSync(new URL(path, root), 'utf8')).join('\n');
if (!flow.includes('appId: ${APP_ID}')) throw new Error('Maestro flow must require the selected application ID');
const ids = [...flow.matchAll(/^\s+id:\s+"?([^"\n]+)"?$/gm)].map(match => match[1].trim());
if (!ids.length) throw new Error('Maestro flow has no stable selectors');
for (const id of ids) {
  const sourcePattern = id === 'search-result-route-kmb:1A:O:1' ? 'search-result-${result.kind}-${result.id}' : id.startsWith('route-stop-') ? 'route-stop-${stop.seq}' : id.startsWith('route-arrivals-') ? 'route-arrivals-${stop.seq}' : id;
  if (!sources.includes(sourcePattern)) throw new Error(`Missing source selector: ${id}`);
}
console.log(`Validated ${ids.length} Maestro selectors.`);

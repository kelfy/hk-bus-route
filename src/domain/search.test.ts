import { expect, it } from 'vitest';
import { createSearchIndex, search } from './search';
import { fixtureSearchIndex, fixtureRoutes, fixtureStops } from '../data/repositories/fixtureStaticData';
it('finds route 1A case-insensitively while preserving direction/service/provider identities', () => {
  const matches = search('1a', fixtureSearchIndex);
  expect(matches[0].kind).toBe('route');
  expect(matches.some(result => result.id === 'kmb:1A:O:1')).toBe(true);
  expect(matches.some(result => result.id === 'kmb:1A:I:1')).toBe(true);
  expect(new Set(matches.map(result => result.id)).size).toBe(matches.length);
  expect(search('１Ａ', fixtureSearchIndex)).toEqual(matches);
});
it('finds captured stops by traditional, simplified and English name substrings', () => {
  for (const query of ['中秀', '中秀茂坪', 'sau mau', 'SAU   MAU']) expect(search(query, fixtureSearchIndex).some(result => result.id === 'kmb:A3ADFCDF8487ADB9')).toBe(true);
  expect(search('机场', fixtureSearchIndex, 100).some(result => result.kind === 'stop' && result.stop.operator === 'CTB' && result.stop.name.tc.includes('機場'))).toBe(true);
});
it('searches across operators, including captured Citybus leading-zero station IDs', () => {
  expect(search('港澳碼頭', fixtureSearchIndex, 100).some(result => result.id === 'ctb:001027')).toBe(true);
  expect(search('1', fixtureSearchIndex).filter(result => result.kind === 'route').some(result => result.id === 'ctb:1:O')).toBe(true);
});
it('handles blank/unknown queries and bounded results without mutation', () => {
  expect(search('', fixtureSearchIndex)).toEqual([]); expect(search('   ', fixtureSearchIndex)).toEqual([]);
  expect(search('no-such-station', fixtureSearchIndex)).toEqual([]);
  expect(search('1', fixtureSearchIndex, 2)).toHaveLength(2);
  expect(search('1', fixtureSearchIndex, 0)).toEqual([]);
  expect(fixtureSearchIndex.entries).toHaveLength(fixtureRoutes.length + fixtureStops.length);
  expect(createSearchIndex([], []).entries).toEqual([]);
});

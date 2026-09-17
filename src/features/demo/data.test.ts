import { describe, expect, it } from 'vitest';
import { searchStops, stops } from './data';
import { dictionaries } from '../../i18n';
import { readFileSync } from 'node:fs';

describe('offline screen demo search', () => {
  it('matches route codes regardless of case and trims whitespace', () => {
    expect(searchStops(' 1a ', 'tc')).toEqual([stops[0]]);
  });
  it('matches localised stop names and destinations, with an empty result', () => {
    expect(searchStops('中环', 'sc')).toEqual([stops[1]]);
    expect(searchStops('star ferry', 'en')).toEqual([stops[0]]);
    expect(searchStops('missing', 'tc')).toEqual([]);
    expect(searchStops('', 'en')).toEqual(stops);
  });
  it('retains captured source names rather than translating them', () => {
    // Text presence validates the illustrative catalogue against the original capture.
    const fixture = readFileSync('fixtures/ctb_stop_001027.json', 'utf8');
    for (const name of Object.values(stops[1].names)) expect(fixture).toContain(name);
  });
  it('provides every prototype copy key in all three languages', () => {
    for (const dictionary of Object.values(dictionaries)) {
      expect(Object.keys(dictionary).sort()).toEqual(Object.keys(dictionaries.tc).sort());
      for (const value of Object.values(dictionary)) expect(value.trim().length).toBeGreaterThan(0);
    }
  });
});

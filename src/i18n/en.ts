import type { tc } from './tc';
export const en: Record<keyof typeof tc, string> = {
  scaffoldReady: 'Project scaffold ready',
  minuteUnit: 'min', due: 'Due', noEstimate: 'No arrival estimate',
  updatedSeconds: 'Updated {seconds}s ago', updatedMinutes: 'Updated {minutes}m {seconds}s ago',
  freshnessUnknown: 'Update time unknown', freshnessUntrusted: 'Update time untrusted', savedData: 'Showing saved data',
  developerGallery: 'Component gallery', sampleData: 'Fixed-clock test data, not live arrival information',
  darkTheme: 'Dark theme', lightTheme: 'Light theme', routePills: 'Route labels', operators: 'Data sources',
  countdowns: 'Countdown states', freshness: 'Update states', regularArrival: 'Normal estimate', arrivingSoon: 'Under three minutes',
  dueArrival: 'Arriving now', unknownArrival: 'Unknown estimate', staleArrival: 'Stale data', boundaryArrival: 'Three-minute boundary',
  openGallery: 'Open component gallery', back: 'Back',
};

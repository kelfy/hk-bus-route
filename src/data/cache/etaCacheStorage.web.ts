import { BrowserEtaCache } from './etaCache';
export async function getEtaCacheStorage(): Promise<BrowserEtaCache> { return new BrowserEtaCache(window.localStorage); }

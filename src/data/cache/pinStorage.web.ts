import { BrowserPinStorage } from './pinRepository';
export async function getPinStorage() { return new BrowserPinStorage(window.localStorage); }

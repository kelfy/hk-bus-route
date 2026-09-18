import { JsonPreferenceStorage } from './preferences';
export async function getPreferenceStorage() { return new JsonPreferenceStorage({ read: key => window.localStorage.getItem(key), write: (key, value) => window.localStorage.setItem(key, value) }); }

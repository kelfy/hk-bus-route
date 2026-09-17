import { tc } from './tc';
import { sc } from './sc';
import { en } from './en';

export type UiLanguage = 'tc' | 'sc' | 'en';
export const dictionaries = { tc, sc, en };
export function copy(lang: UiLanguage, key: keyof typeof tc, values: Record<string, number> = {}) {
  return Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), dictionaries[lang][key] as string);
}

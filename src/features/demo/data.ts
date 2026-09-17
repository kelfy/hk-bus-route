import type { UiLanguage } from '../../i18n';
// Captured source names, with intentionally synthetic arrival values. No API payload is cast here.
export const stops = [
  { id: 'A3ADFCDF8487ADB9', operator: 'KMB' as const, code: '1A', names: { tc: '中秀茂坪 (KT975)', sc: '中秀茂坪 (KT975)', en: 'SAU MAU PING (CENTRAL) (KT975)' }, destination: { tc: '尖沙咀碼頭', sc: '尖沙咀码头', en: 'STAR FERRY' }, minutes: [4, 12, 19] },
  { id: '001027', operator: 'CTB' as const, code: '1', names: { tc: '中環 (港澳碼頭)', sc: '中环 (港澳码头)', en: 'Central (Macao Ferry)' }, destination: { tc: '跑馬地 (上)', sc: '跑马地 (上)', en: 'Happy Valley (Upper)' }, minutes: [2, 9, 17] },
];
export const routeStops = [stops[0].names,
  { tc: '秀安樓 (KT390)', sc: '秀安楼 (KT390)', en: 'SAU ON HOUSE (KT390)' },
  { tc: '秀明樓 (KT393)', sc: '秀明楼 (KT393)', en: 'SAU MING HOUSE (KT393)' },
  { tc: '梁式芝書院 (KT512)', sc: '梁式芝书院 (KT512)', en: 'LEUNG SHEK CHEE COLLEGE (KT512)' },
  { tc: '曉茵邨 (KT512a)', sc: '晓茵邨 (KT512a)', en: 'HIU YAN ESTATE (KT512a)' },
];
export function searchStops(query: string, lang: UiLanguage) {
  const needle = query.trim().toLocaleLowerCase();
  return stops.filter(stop => [stop.code, stop.names[lang], stop.destination[lang]].some(value => value.toLocaleLowerCase().includes(needle)));
}

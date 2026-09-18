import type { StaticSnapshot } from '../../data/cache/staticSnapshot';
import type { ImportProgress } from '../../data/repositories/staticImporter';
import { create } from 'zustand';
import type { Lang } from '../../domain/models';
import type { TransportMode } from '../../data/repositories/etaRepository';
import type { ThemeMode } from '../../ui/theme';
interface AppState {
  preferencesReady: boolean; preferencesError: boolean;
  catalogueProgress?: ImportProgress;
  lang: Lang; mode: ThemeMode; big: boolean; transport: TransportMode; pins: string[]; pinsReady: boolean; pinStorageError: boolean; etaCacheReady: boolean; etaCacheError: boolean; catalogue?: StaticSnapshot; catalogueReady: boolean; catalogueError: boolean; widgetError: boolean; catalogueUpdating: boolean; catalogueRetry: number; retryCatalogue: () => void;
  setLang: (lang: Lang) => void; setMode: (mode: ThemeMode) => void; setBig: (big: boolean) => void;
  setTransport: (transport: TransportMode) => void; togglePin: (id: string) => void; clearPins: () => void;
}
export const useAppStore = create<AppState>(set => ({
  preferencesReady: false, preferencesError: false,
  lang: 'tc', mode: 'dark', big: false, transport: process.env.EXPO_PUBLIC_USE_FIXTURES === '1' ? 'fixtures' : 'live',
  pinsReady: false, pinStorageError: false, etaCacheReady: false, etaCacheError: false, catalogueReady: false, catalogueError: false, widgetError: false, catalogueUpdating: false, catalogueRetry: 0, retryCatalogue: () => set(state => ({ catalogueRetry: state.catalogueRetry + 1 })),
  pins: ['kmb:A3ADFCDF8487ADB9', 'ctb:001027'],
  setLang: lang => set({ lang }), setMode: mode => set({ mode }), setBig: big => set({ big }), setTransport: transport => set({ transport }),
  togglePin: id => set(state => ({ pins: state.pins.includes(id) ? state.pins.filter(pin => pin !== id) : [...state.pins, id] })), clearPins: () => set({ pins: [] }),
}));

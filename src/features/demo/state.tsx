import { createContext, useContext, useState, type ReactNode } from 'react';
import type { UiLanguage } from '../../i18n';
import { ThemeProvider, type ThemeMode } from '../../ui/theme';
import { stops } from './data';
export type Scenario = 'normal' | 'offline' | 'empty';
function useDemoState() {
  const [lang, setLang] = useState<UiLanguage>('tc');
  const [mode, setMode] = useState<ThemeMode>('dark');
  const [big, setBig] = useState(false);
  const [scenario, setScenario] = useState<Scenario>('normal');
  const [pins, setPins] = useState<string[]>(stops.map(stop => stop.id));
  const [age, setAge] = useState(12);
  const togglePin = (id: string) => setPins(current => current.includes(id) ? current.filter(pin => pin !== id) : [...current, id]);
  return { lang, setLang, mode, setMode, big, setBig, scenario, setScenario, pins, togglePin, age, setAge };
}
const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const state = useDemoState();
  return <DemoContext.Provider value={state}><ThemeProvider mode={state.mode}>{children}</ThemeProvider></DemoContext.Provider>;
}
export function useDemo() {
  const state = useContext(DemoContext);
  if (!state) throw new Error('DemoProvider required');
  return state;
}

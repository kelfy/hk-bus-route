import { createContext, useContext, type PropsWithChildren } from 'react';
import { color } from './tokens/color';

export type ThemeMode = 'dark' | 'light';
export type Palette = { [Key in Exclude<keyof typeof color, 'light'>]: string };
const { light, ...dark } = color;
export const palettes: Record<ThemeMode, Palette> = { dark, light: { ...dark, ...light } };
const ThemeContext = createContext<Palette>(palettes.dark);

export function ThemeProvider({ mode, children }: PropsWithChildren<{ mode: ThemeMode }>) {
  return <ThemeContext.Provider value={palettes[mode]}>{children}</ThemeContext.Provider>;
}

export function usePalette() {
  return useContext(ThemeContext);
}

import type { WidgetEntry } from '../../domain/widget';
import type { Palette } from '../../ui/theme';
export function widgetSupported() { return false; }
export async function publishWidget(_entries: readonly WidgetEntry[], _palette: Palette): Promise<void> { /* iOS development builds only. */ }

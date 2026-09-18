import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { WidgetEntry } from '../../domain/widget';
import type { Palette } from '../../ui/theme';
export function widgetSupported() { return Constants.executionEnvironment !== ExecutionEnvironment.StoreClient; }
export async function publishWidget(entries: readonly WidgetEntry[], palette: Palette): Promise<void> {
  if (!widgetSupported()) return;
  const { default: widget } = await import('./EtaWidget');
  widget.updateTimeline(entries.map(entry => ({ date: new Date(entry.date), props: { ...entry.props, colors: { surface: palette.surface, primary: palette.textPrimary, secondary: palette.textSecondary, muted: palette.textMuted, accent: palette.accent, soon: palette.soon } } })));
}

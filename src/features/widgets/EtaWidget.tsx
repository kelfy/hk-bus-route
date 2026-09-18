import { HStack, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetProps } from '../../domain/widget';
export interface EtaWidgetProps extends WidgetProps { colors: { surface: string; primary: string; secondary: string; muted: string; accent: string; soon: string } }
const Layout = (props: EtaWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  // All data/tokens are props. Only Expo UI components/modifiers are runtime built-ins.
  const rows = environment.widgetFamily === 'systemSmall' ? props.rows.slice(0, 1) : props.rows;
  return <VStack alignment="leading" spacing={8} modifiers={[containerBackground(props.colors.surface, 'widget'), widgetURL(props.url)]}>
    <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(props.colors.primary), lineLimit(1)]}>{props.stopName}</Text>
    {rows.length ? rows.map(row => <HStack key={row.id} spacing={8}>
      <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(props.colors.accent)]}>{row.code}</Text>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(props.colors.secondary), lineLimit(1), frame({ maxWidth: Infinity, alignment: 'leading' })]}>{row.destination}</Text>
      <Text modifiers={[font({ size: 19, weight: 'bold' }), foregroundStyle(row.stale ? props.colors.muted : row.soon ? props.colors.soon : props.colors.primary)]}>{row.countdown}</Text>
    </HStack>) : <Text modifiers={[font({ size: 12 }), foregroundStyle(props.colors.secondary)]}>{props.emptyText}</Text>}
    <Text modifiers={[font({ size: 9 }), foregroundStyle(props.colors.muted), lineLimit(1)]}>{props.updatedLabel}</Text>
    <Text modifiers={[font({ size: 9 }), foregroundStyle(props.colors.muted), lineLimit(1)]}>{props.sourceLabel}</Text>
  </VStack>;
};
export default createWidget('HKTransitEtaWidget', Layout);

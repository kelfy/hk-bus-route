import type { StopService } from '../../domain/models';
import { useAppStore } from './store';
import { AppText } from './ui';
/** Preserve provider alerts even when the selected service has no arrivals. */
export function ServiceNotices({ services = [] }: { services?: readonly StopService[] }) {
  const lang = useAppStore(state => state.lang);
  const notices = [...new Set(services.map(service => service.description?.[lang]).filter((text): text is string => !!text))];
  return <>{notices.map(text => <AppText key={text} size={13} warn>{text}</AppText>)}</>;
}

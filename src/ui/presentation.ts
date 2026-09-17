import { copy, type UiLanguage } from '../i18n';

// Presentation-only state: does not parse provider dates or derive ETA minutes (T0.4).
export function countdownPresentation(minutes: number | null, stale = false, lang: UiLanguage = 'tc') {
  if (stale || minutes === null || !Number.isFinite(minutes) || minutes < 0) {
    return { value: '—', suffix: '', tone: 'textMuted' as const, label: copy(lang, stale ? 'savedData' : 'noEstimate') };
  }
  const whole = Math.floor(minutes);
  return {
    value: whole === 0 ? copy(lang, 'due') : String(whole),
    suffix: whole === 0 ? '' : copy(lang, 'minuteUnit'),
    tone: minutes < 3 ? 'soon' as const : 'textPrimary' as const,
    label: whole === 0 ? copy(lang, 'due') : `${whole} ${copy(lang, 'minuteUnit')}`,
  };
}

export function freshnessPresentation(ageSeconds: number | null, lang: UiLanguage = 'tc') {
  if (ageSeconds === null || !Number.isFinite(ageSeconds)) {
    return { text: copy(lang, 'freshnessUnknown'), stale: true };
  }
  if (ageSeconds < -60) return { text: copy(lang, 'freshnessUntrusted'), stale: true };
  const elapsed = Math.max(0, Math.floor(ageSeconds));
  const stale = ageSeconds > 120;
  const text = elapsed < 60
    ? copy(lang, 'updatedSeconds', { seconds: elapsed })
    : copy(lang, 'updatedMinutes', { minutes: Math.floor(elapsed / 60), seconds: elapsed % 60 });
  return { text: stale ? `${text} · ${copy(lang, 'savedData')}` : text, stale };
}

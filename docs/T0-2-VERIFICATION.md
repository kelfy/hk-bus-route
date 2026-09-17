# T0.2 — design tokens and primitives

Implemented colour/type/spacing tokens, dark-default ThemeProvider, RoutePill, neutral
OperatorChip, Countdown and FreshnessLine. Gallery route: `/dev/kitchen-sink`;
`?lang=en` / `?lang=sc` preview other dictionaries. Scaffold links to the gallery.

Countdown receives display minutes and a stale flag, never fetches or runs a hidden timer.
Stale/null/invalid values display a dash. Exactly 3 minutes is normal; under 3 is soon.
Freshness receives observation age from parent; >120 s warns; missing/untrusted age warns.
Provider date parsing/expiry calculation remain T0.4/T0.5 responsibilities.

Theme colours match DESIGN.md exactly. No contrast override was applied without owner choice.
System text fallback is currently used; numeric glyphs use bold tabular figures. Design font-face
names are recorded as token metadata, not a claim that SF Pro Rounded is registered on native.
No custom Latin font is imposed on CJK. Native text scaling is not disabled; AX3 is unverified.
Chip height is minimum 20 rather than clipped fixed height, so scaled text can expand.

New dev dependencies: @types/react-dom ~19.2 and @types/react-native-web support typed offline
render regression tests using the existing React DOM/native-web runtime. No new runtime dependency.

Actual verification:
- `npm run typecheck`: exit 0, tsc --noEmit, no diagnostics.
- `npm run lint`: exit 0, eslint ., no diagnostics.
- `npm test`: 5 files / 17 tests passed (includes the existing 11-test Python smoke harness).
- `npx expo export --platform all --output-dir work/t0-2-export`: exit 0; Web, Android and iOS Bundled.
- Browser verification: toggled both themes at 390×844; all four primitives render; null/stale
  dashes and freshness warning/unknown/untrusted states visible. tc/en/sc wording checked on
  the actual gallery route. Native rendering and native accessibility are not proven by RN Web.
- `git diff --check`: exit 0.

Saved user-facing screenshots: kitchen-sink-dark.png, kitchen-sink-light.png and corresponding
*-freshness.png lower-scroll screenshots in the task's outputs directory. These are actual browser
captures, not mockup HTML. Viewport override reset after verification. Local Metro preview kept
running on localhost:8099 for review; no live provider requests were made for T0.2.

Unverified: native simulator/device fonts, SF Pro Rounded face registration, Dynamic Type AX3.
Light-mode amber/muted text contrast remains unchanged pending owner selection; no WCAG claim.

# Native acceptance flows

`fixture-route.yaml` exercises the formal app, not the `/demo` pages: cold launch, Search, a real
captured route, the native route-map container, the connected station timeline, next-three ETA
expansion and Stop Detail controls.

Build the development app with `EXPO_PUBLIC_USE_FIXTURES=1`. The native application identifier is
still an owner decision, so the flow intentionally requires it at execution time instead of
hard-coding a provisional ID:

```sh
APP_ID=your.independent.bundle.id maestro test .maestro/fixture-route.yaml
```

Run `npm run maestro:validate` without a simulator to verify that every stable selector used by the
flow still exists in the source. iOS/Android execution remains a release checkpoint because MapLibre
requires the configured development build and cannot be accepted in Expo Go.

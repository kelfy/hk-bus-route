# Preference persistence

Language, dark/light theme and large-text choice are stored in one strictly validated version-1 JSON record. Pins remain in their separate ordered store; ETA transport mode deliberately stays session-only so preview fixture mode is not silently restored as live startup behaviour.

Native storage uses a reused MMKV instance, loaded lazily after an Expo Go guard. Expo Go/absent native storage retains session preferences and reports that they could not be saved. Web preview uses localStorage. There are no credentials, location records, pinned stops or ETA payloads in the preference record.

Settings edits wait for hydration. Writes are ordered; a failed write does not break subsequent edits. Corrupt/future profiles are preserved and not overwritten by automatic default seeding. Disposed connections neither hydrate nor seed.

Offline tests cover read/reopen, strict/future validation, hydration isolation, ordered rapid edits, error recovery and disposal. Web reload acceptance is recorded in the current progress report. Native MMKV build/runtime restart remains unverified until a development build with an explicitly selected provisional independent bundle ID is available. No prebuild was performed without that selection.

# Open-source notices

About links to `/licenses`, listing the 23 direct npm dependencies at their installed locked versions. Individual entries display verbatim licence text, copyright and bundled nested notices; the SwiftUI package's vendored segmented-control notice is preserved as well. Sources link to the repository declared by the installed package. No operator branding is used.

Regenerate after changing dependencies with `node scripts/generate-licenses.mjs`. The inventory is Zod validated and includes a lockfile SHA-256; an offline test rejects stale inventory and checks the MapLibre text remains exact. Expo Router/UI declare the Expo monorepo MIT licence but their npm packages omit its root file; the generator preserves the installed Expo monorepo licence and labels that provenance. It does not guess missing licences from generic templates.

This is a direct npm dependency inventory, not a complete release licence audit. Before release, review transitive/bundled native Pods/Gradle/font licences and source-specific open-data reuse terms. The current repo also has a scaffold-provided Expo MIT `LICENSE` while package metadata declares `0BSD`; the owner's intended licence for original app code still needs to be resolved. Neither this page nor data attribution establishes a right to operator branding or implies affiliation.

# Gamma component provenance

Retrieved 27 October 2026 through the authenticated Gamma — Nocturne Playground MCP: gamma_get_component(button, includeSource=true), gamma_get_component(range-slider, includeSource=true), plus range-slider usage brief.

React sources are unmodified. The tool returned the full library stylesheet; only the contiguous Button/spinner and Range slider production rules are retained in controls.css, with spin keyframes and reduced-motion treatment. No preview CSS, duplicate library, external fonts or theme reset is imported.

The MCP response did not supply a repository commit identifier. These content hashes pin this retrieved snapshot; do not invent a commit or equate catalogue review with runtime validation.

- RangeSlider.tsx: SHA256 59093142525d4b505193ed68179d4894b57d7254fa532ccfcc2ed47273842470
- controls.css: SHA256 d6b146e477226b5a44de2d8eada40277608d14f06fc8e43e9f78f34e46664a44
- GammaButton.tsx: SHA256 a8ffa0370e5c559c106b5bb6f95d29f62a7bd2536e21a67c87bb87bbaeb9c773

Canonical repository: https://github.com/skunkworq/gamma
App adapter: app/editorial.css maps the maintained site palette/fonts and supports the existing theme state.

## Action menu — 28 October 2026

Retrieved through the authenticated Gamma MCP during FOLIO-005 review. The maintained ActionMenu React source and portable action-menu CSS are copied unchanged; no shortcut bindings are implied. Equation supplies the existing two copy actions and keeps asynchronous feedback outside the closing menu. Local sizing adapters remain in `app/editorial.css`; `app/globals.css` imports the portable stylesheet.

- ActionMenu.tsx: SHA256 fa7fab17f819f6ae42645b6087fbc6fee3c145dc13acacf402e1a31cd584a4e2
- action-menu.css: SHA256 f72c9e53d40d0733255da356913ca19bccec95598ef2d62c0b79af0113d4472a

No upstream commit identifier was supplied; these are snapshot content hashes, not runtime acceptance evidence.

## Vectors controls extension — 23 December 2026

Adapted from the local canonical Gamma repository (`~/projects/gamma/src/components/`, upstream `https://github.com/skunkworq/gamma`) to bring `/vectors/` and `/vectors/grounded/` onto the Gamma control language (ArcSelect visual menu/trigger, SearchField, Badge) while preserving semantic `<select>` form contracts, explicit label bindings, and zero inline `<svg>` nodes inside collection filter regions.

- GammaSelect.tsx: SHA256 e44bc32ba73aad6527abd398c3595fe71529ad5d40e2627b5b66b71dd55bb38e
- select.css: SHA256 99f03529a9c20059c3e7d1234140d7c8263683a50e3cbb13c22418df004b0a19
- SearchField.tsx: SHA256 dff1d71a5fad1f1a321ec83cf48e5e65a29f3b0bfdf9ed338d84d9ae26c0f71f
- search-field.css: SHA256 8dfb52a51962f2001bb12b94d3f6126844f05c69a3ad270f080bb148c9688fe6
- Badge.tsx: SHA256 11188bcad5b1d918fb6593ad45a344f9c05b4786d0cd1eb8e95c3abc0b2a4a45
- badge.css: SHA256 4070301f720d4983695030a65a372ef30a2ca507f1ed5c0a33f61b2c669e46a6

Scoped Vectors editorial tokens live in `app/editorial.css` (`.vectors-library`); stylesheets are imported in `app/globals.css`.

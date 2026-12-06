# Changelog

## v0.4.0 - 2026-12-06

- Missing sensor inputs count as zero in formulas by default. Set `missing: strict`
  on the card or a derived column to keep the previous behavior. Entirely empty
  months stay blank. Fixes #2 and #3 through #5.
- Fixed the frozen month column showing scrolled content through it, and softened
  row stripes and highlights in light and dark mode. (#6)
- Simplified entity setup, locale lookups, and export formatting. (#7)

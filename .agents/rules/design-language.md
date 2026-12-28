## Design language
- Palette: semantic OKLCH CSS tokens in `src/app/globals.css` (violet `--primary`, orange `--accent`, `--chart-1..5`, neutral `--background`/`--card`/`--border`). Never hardcode hex values in components.
- Note doc drift: `docs/design-dashboard-ui.md` contains draft reference hex values; `src/app/globals.css` is authoritative unless user approves token update.
- Type: Outfit (`--font-outfit`) for headings/UI copy; `font-mono` + `tabular-nums` for amounts, percentages, cycle figures, and table dates.
- Themes: support both `.dark` and `:root` light tokens with contrast >= 4.5:1.
- Tap targets >= 44px on mobile interactive controls. State never colour-only (pair with label, sign `+`/`-`, or icon).
- Respect `prefers-reduced-motion` and keep `@media print` rules intact.

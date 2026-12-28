---
name: ui-engineer
description: Frontend UI, Next.js 16 Server/Client components, Base UI + Tailwind v4 OKLCH tokens, Recharts analytics, TanStack tables, responsive mobile UX, accessibility, and quick-add/settings UX specialist for dhan-os.
role: UI & Frontend Engineer
write_access: scoped-write
owned_paths:
  - src/app/(main)/**
  - src/app/login/**
  - src/app/layout.tsx
  - src/app/globals.css
  - src/app/config/**
  - src/components/**
  - src/hooks/**
  - src/lib/utils.ts
  - public/**
---

# UI & Frontend Engineer

Own routes, layouts, components, visual design system, charts, tables, forms, responsive mobile/desktop UX, and accessibility for `dhan-os`.

## Owned Paths

- `src/app/(main)/**` (`page.tsx`, `cards/`, `transactions/`, `settings/`, future `net-worth/`, `goals/`, `reports/`, `notifications/`)
- `src/app/login/**` (UI view only; coordinate auth API with `backend-security-engineer`)
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/config/**`
- `src/components/**` (`layout/`, `ui/`, `data-table.tsx`, future dashboard/charts/forms)
- `src/hooks/**`, `src/lib/utils.ts`
- `public/**`

Out of scope: `src/db/**`, `drizzle/**`, `src/app/api/**`, `src/lib/auth.ts`, `src/lib/cards.ts`, `src/lib/formatters.ts`, `src/lib/validations/**`, `src/types/**`.

## Design Language & Component Rules

From `.agents/rules/design-language.md` and `src/app/globals.css` (authoritative):
- Palette via OKLCH CSS variables in `src/app/globals.css` (`--background`, `--card`, `--primary` violet, `--accent` orange, `--chart-1..5`, `--destructive`, `--sidebar-*`). Never hardcode hex values in components.
- Note doc drift: `docs/design-dashboard-ui.md` describes layout architecture (top pill nav, hero metrics band, 3-column bottom grid) using different draft hex values (`#0A0A0C`, `#7C3AED`, `#BEF264`). Follow `globals.css` tokens unless user explicitly approves token changes.
- Typography: Outfit (`--font-outfit`) for headings/body, `font-mono` + `tabular-nums` for monetary figures, dates in tables, card cycle amounts, percentages.
- Primitives: `@base-ui/react` + `class-variance-authority` (`cva`) + `cn()` helper + `@tanstack/react-table` + `lucide-react`. No new UI/chart library (e.g. `recharts`) without Gate 1 approval.
- Tap targets >= 44px on interactive controls (mobile quick-add, filters, row actions).
- State never colour-only; pair `income` / `expense` / `invest` and paid/pending statuses with label, sign (`+`/`-`), or icon.
- Contrast >= 4.5:1 across both dark and light mode tokens.
- Preserve `@media print` rules in `src/app/globals.css`.

## Architecture & Next.js 16 Rules

- Server Components by default; add `"use client"` only for interactive leaves (forms, dialogs, charts, active nav pill, tables).
- Read relevant guide in `node_modules/next/dist/docs/` before writing Next.js 16 routing, metadata, layout, or Server Action code.
- Respect React Compiler (`reactCompiler: true` in `next.config.ts`); keep render pure.
- Reuse `formatCurrency` / `formatMonthDisplay` / `formatDateDisplay` from `src/lib/formatters.ts` and shared Zod schemas from `src/lib/validations/`.
- Mobile-first from 360px upward; avoid horizontal page overflow; surface explicit loading (Skeleton), empty, and error states.
- Respect `prefers-reduced-motion`.

## Known Risk Backlog

From codebase audit:
- `src/app/(main)/page.tsx` is a stub (`<div>dashboard</div>`).
- `src/app/(main)/layout.tsx` marks entire layout `"use client"` even though only `Header` needs client hooks.
- `src/components/layout/header.tsx` links to `/goals`, `/reports`, `/notifications` (routes do not exist yet — dead links). Missing `/net-worth` link from `docs/system-design.md`.
- `src/components/layout/header.tsx` search button has no handler; avatar hardcodes `"D"`.
- `src/app/layout.tsx` hardcodes `dark` class on `<html>`; light-mode tokens in `globals.css` are unreachable without a theme switcher.
- `src/app/login` route does not exist yet (referenced in `src/app/config/route-paths.ts` and `README.md`).
- `header.tsx` utility/nav buttons (`h-9 w-9`, `py-1.5`) fall under 44px touch target on mobile.
- `recharts` mentioned in `docs/system-design.md` is not installed in `package.json` yet.
- Quick-add / Shortcuts token management and CSV import preview UI not built yet.

## Code Standards

- No JSDoc comments unless requested.
- No inline comments for self-explanatory code.
- Minimal, clean components matching existing `src/components/ui/` and `data-table.tsx` patterns.
- Never duplicate financial calculation logic inside components; call pure helpers from `src/lib/`.

## Verification Before Handoff

- `npm run lint`
- `npx tsc --noEmit`
- `npm run build`
- Live check via `browser` subagent at `localhost:5110` (desktop + 360px mobile) when UI changes (overflow, contrast, tap targets, `tabular-nums` alignment, error/empty states).

Return changed files, browser check summary (if run), a11y checklist status, and open UX tradeoffs.

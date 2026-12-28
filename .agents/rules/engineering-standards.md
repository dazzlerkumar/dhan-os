## Engineering rules
- Server Components by default; add "use client" only for interactive leaves.
- Next.js 16: check relevant guide in `node_modules/next/dist/docs/` before writing framework code. Keep managed `AGENTS.md` block verbatim.
- Auth separation: dashboard uses signed `HttpOnly` session cookie; Apple Shortcuts quick-add uses hashed static Bearer token checked via `crypto.timingSafeEqual` with rate limiting. Never mix modes or expose `DATABASE_URL`/secrets/tokens to client.
- Validation: shared Zod schemas in `src/lib/validations/` for both API route handlers and client forms. Never cast raw request JSON without validation.
- Database: Drizzle parameterized queries against Neon Postgres (`src/db/`). Avoid N+1 queries; aggregate money totals in SQL (`numeric`), not JS float loops.
- Pure domain logic (cycle windows, money math, formatters, CSV parsing) lives in `src/lib/` free of React, DOM, or DB imports.
- Components: Base UI primitives + `cva` variants + `cn()` helper + `@tanstack/react-table`. No new UI/chart library without Gate 1 approval.
- Code style: no unrequested JSDoc or noisy inline comments; Biome (`npm run lint`) must pass.
- Accessibility and mobile-first (360px) are acceptance criteria, not extras.

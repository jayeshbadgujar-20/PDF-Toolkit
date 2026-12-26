# Rules for AI assistants and contributors
- TypeScript strict mode; no `any`.
- No network calls with user files. No analytics on file names or content.
- PDF logic lives in `src/lib/pdf` as pure functions; no React imports there.
- Components never call pdf-lib directly; they go through the worker client.
- Tailwind only, using the tokens in docs/DESIGN.md. No new colours.
- Every PDF function has a unit test.
- Work one phase of docs/IMPLEMENTATION_PLAN.md at a time.

# PDF Toolkit

Merge, split and reorder PDF pages entirely in the browser. No backend; files never leave the device.

**Stack:** React, TypeScript, Vite, Tailwind CSS, pdf-lib, pdfjs-dist, dnd-kit, fflate, vite-plugin-pwa

PDF operations run locally in the browser. The offline service worker caches
only the static app shell and build assets; selected PDFs are never uploaded or
stored in Cache Storage.

## Setup
```bash
npm install
npm run dev
```

Requires Node.js 20.19 or newer.

Run checks with `npm run lint`, `npx tsc -b`, `npx vitest run`, and `npm run build`.

## Deploy to Vercel
The repository includes SPA rewrites in `vercel.json`. Import the project into
Vercel and use `npm run build` as the build command and `dist` as the output
directory. Deployment is not automatic; it requires access to the project
owner's Vercel account.

To verify offline support locally, run `npm run build` and `npm run preview`,
open the app once, then reload after going offline. Only static app assets
should be present in Cache Storage.

## Docs
- [Requirements](PRD.md)
- [Architecture](ARCHITECTURE.md)
- [Design](DESIGN.md)
- [Implementation plan](IMPLEMENTATION_PLAN.md)
- [Testing](TESTING.md)
- [Coding rules](CLAUDE.md)

# Implementation plan

## Phase 1: Setup
- [x] Vite, Tailwind plugin, router, layout, tokens
- [x] Dropzone with type and size validation
**Exit:** a chosen file's name and page count appear.

## Phase 2: PDF core
- [x] `ranges.ts`, `build`, worker and client
- [x] Unit tests
**Exit:** tests pass.

## Phase 3: Merge
- [x] File list, drag to sort, download
**Exit:** three files merge in the chosen order.

## Phase 4: Split
- [x] Range input, every-page mode, ZIP with fflate
**Exit:** `1-3, 5` gives two correct files.

## Phase 5: Reorder
- [x] Lazy thumbnails, sortable grid, rotate, delete, one-step undo
**Exit:** download matches the grid.

## Phase 6: Polish and release
- [x] Error/mobile/keyboard polish, offline app shell, update prompt, Vercel SPA config
**Exit:** static app assets can load offline; user PDFs are never cached. Vercel
deployment is ready but requires the owner's account and approval.

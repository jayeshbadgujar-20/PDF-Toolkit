# Architecture

```mermaid
flowchart LR
  UI[React pages] --> S[React in-memory state]
  UI --> T[pdfjs-dist: lazy thumbnails]
  S --> C[Worker client]
  C --> W[Web Worker: pdf-lib, fflate]
  W --> D[Blob download]
```

## Folders
```
src/
  app/          router, layout
  features/     merge/  split/  reorder/
  components/   Dropzone, ToolNavigation
  lib/pdf/      build.ts, ranges.ts, split.ts, pageRefs.ts
  workers/      pdf.worker.ts, client.ts, protocol.ts
  store/        files.ts
  types/        pdf.ts
```

## Data model
```ts
interface SourceFile { id: string; name: string; bytes: Uint8Array; pageCount: number }
interface PageRef { id: string; fileId: string; pageIndex: number; rotation: 0 | 90 | 180 | 270 }
```
Editing changes only the `PageRef[]` list. Source bytes are never modified.

## PDF core
`parsePageRanges` accepts 1-based user ranges and returns zero-based page indices.
`buildPdf(files, pages)` rejects empty page lists, missing sources, and invalid
indices; it caches loaded sources, copies pages in the requested order, and adds
each requested rotation to the source page's existing rotation.

The worker client copies source buffers before transferring them and correlates
responses by request ID. Encrypted and corrupt documents are rejected with the
PDF library's error message.

## Core function
```ts
import { PDFDocument, degrees } from 'pdf-lib';

export async function buildPdf(
  files: ReadonlyMap<string, Uint8Array>,
  pages: readonly PageRef[],
) {
  if (pages.length === 0) throw new RangeError('At least one page is required');
  const out = await PDFDocument.create();
  const docs = new Map<string, PDFDocument>();
  for (const p of pages) {
    let src = docs.get(p.fileId);
    if (!src) {
      const bytes = files.get(p.fileId);
      if (!bytes) throw new Error(`Missing source: ${p.fileId}`);
      src = await PDFDocument.load(bytes.slice());
      docs.set(p.fileId, src);
    }
    if (p.pageIndex < 0 || p.pageIndex >= src.getPageCount()) {
      throw new RangeError(`Invalid page index: ${p.pageIndex}`);
    }
    const [page] = await out.copyPages(src, [p.pageIndex]);
    page.setRotation(degrees((page.getRotation().angle + p.rotation) % 360));
    out.addPage(page);
  }
  return out.save();
}
```
Merge, split and reorder call `buildPdf` with different page lists. If profiling
shows copying is slow, group consecutive pages into one `copyPages` call.

## Key decisions
- **pdf-lib writes, pdfjs-dist renders.** pdf-lib cannot draw thumbnails.
- **pdf.js worker:** set `GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()`.
- **Buffers:** pass `bytes.slice()` to pdf.js, because it can detach the buffer it receives.
- **Lazy thumbnails:** render only when visible (IntersectionObserver).
- **Reorder:** page edits update in-memory `PageRef[]` data; thumbnails reuse the
  loaded pdf.js document and output is assembled in the PDF worker.
- **One-step undo:** each page edit retains only the immediately previous page
  list; undo history is discarded when a different source PDF is selected.
- **State in memory only.** Files are not persisted.
- **Offline shell only:** the service worker precaches the app shell and
  allowlisted static build assets. It has no runtime caching rules for user
  documents or arbitrary requests.
- **Vercel SPA routing:** direct tool URLs rewrite to `index.html`; publishing
  is not performed by the project build.

## Errors
| Case | Handling |
|---|---|
| Encrypted PDF | Reject with a message. `ignoreEncryption` does not decrypt. |
| Corrupt or non-PDF file | Reject that file, keep the others |
| Out of memory | Suggest smaller batches |

## Known limits
- Bookmarks and form fields may not survive page copying.
- pdf-lib has had no release in years; keeping it behind `lib/pdf` makes replacement easy.

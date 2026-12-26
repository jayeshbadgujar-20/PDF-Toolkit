# Testing

## Unit (Vitest)
- File selection: PDF extension/MIME checks, empty and invalid sizes, and the 100 MB warning boundary.
- Ranges: `1-3,5`, spaces, `3-1`, `0`, beyond page count, empty.
- Build: page count, order, rotation added to existing rotation.
- Merge: three source PDFs produce pages in the selected file order.
- Split: `1-3, 5` creates two correct PDFs in a ZIP; every-page mode creates one PDF per page.
- Reorder: page references preserve source indices, move without mutation,
  rotate through quarter turns, remove pages, and reject invalid page counts.
- Worker client: copied buffers, correlated responses, and worker/PDF error propagation.

## Manual
- Merge three PDFs in a chosen order, remove one, reorder with drag and keyboard controls, and download the output.
- Split `1-3, 5` and every-page mode; confirm ZIP contents and filenames.
- Reorder pages by drag, keyboard, and move buttons; rotate, delete, undo, and
  confirm the downloaded PDF follows the visible order.
- Submit invalid files and verify dismissible error toasts; complete an action
  and verify its success toast dismisses automatically.
- Build and preview the PWA, install it on a phone, then reload in airplane
  mode; verify the app shell loads and no PDF appears in Cache Storage.
- Open and refresh `/split` and `/reorder` on the Vercel preview deployment.
- Encrypted, corrupt, scanned and 200-page files.
- Mixed page sizes and landscape pages.
- Chrome, Firefox, Android Chrome, iOS Safari.
- DevTools Network tab: no file data is sent.
- Offline reload after first visit.

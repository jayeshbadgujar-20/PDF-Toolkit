# Requirements

## Users
Students, job applicants and office staff who need quick PDF edits without uploading private files.

## Features (v1)
| Tool | Behaviour | Done when |
|---|---|---|
| Merge | Add several PDFs, drag to order, download one file | Page count equals the sum of inputs |
| Split | By ranges (`1-3, 5, 8-10`) or every page; several outputs as ZIP | Invalid ranges show a clear message |
| Reorder | Thumbnail grid; drag, rotate, delete, download | Output matches the grid exactly |

## Non-functional
- Works offline after first load (PWA).
- UI stays responsive with a 200-page file.
- Keyboard accessible; usable at 360 px width.
- Soft warning above 100 MB total.

## Out of scope (v1)
Password removal, compression, OCR, text editing, accounts.

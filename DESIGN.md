# Design

**Principle:** calm, mostly neutral, one accent. The documents are the focus.

## Tokens (`src/index.css`)
```css
@import "tailwindcss";
@theme {
  --color-bg: #fafafa;
  --color-surface: #ffffff;
  --color-text: #18181b;
  --color-muted: #63636b;
  --color-border: #e4e4e7;
  --color-accent: #1f4fbf;
  --color-danger: #b42318;
}
```
Use as `bg-surface`, `text-muted`, `border-border`, `bg-accent`.

## Type and spacing
- System font stack; sizes 14, 16, 20, 28.
- 4 px spacing scale; `rounded-lg`; borders instead of heavy shadows.

## Screens
```
Home                 Tool page
[Merge]              Title + one-line help
[Split]              [ Drop PDFs here / Browse ]
[Reorder]            [ thumbnail grid ]
Privacy note         sticky bar: count | Clear | Download
```

## Components and states
- **Dropzone:** idle, drag-over, loading, error.
- **PageThumb:** page number, rotate, delete, drag handle.
- **Button:** primary (accent), secondary (border), disabled, busy.
- Empty, progress and success states on every tool.
- **Toast:** errors use the danger token and remain until dismissed; success
  messages use the accent token and dismiss automatically.

## Accessibility
- Visible focus ring; touch targets at least 44 px.
- dnd-kit keyboard sensor, plus Move left / Move right buttons.
- Announce results with `aria-live`.

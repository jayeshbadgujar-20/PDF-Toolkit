import { NavLink } from "react-router-dom";

const linkClass =
  "min-h-11 rounded-lg border px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent";

function navigationClass(isActive: boolean): string {
  return `${linkClass} ${
    isActive
      ? "border-accent bg-accent text-surface"
      : "border-transparent text-muted hover:bg-bg hover:text-text"
  }`;
}

export function ToolNavigation() {
  return (
    <nav aria-label="PDF tools" className="flex flex-wrap gap-2">
      <NavLink className={({ isActive }) => navigationClass(isActive)} end to="/">
        Merge
      </NavLink>
      <NavLink
        className={({ isActive }) => navigationClass(isActive)}
        to="/split"
      >
        Split
      </NavLink>
      <NavLink
        className={({ isActive }) => navigationClass(isActive)}
        to="/reorder"
      >
        Reorder
      </NavLink>
    </nav>
  );
}

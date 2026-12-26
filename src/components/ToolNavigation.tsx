import { NavLink } from "react-router-dom";

const linkClass =
  "min-h-11 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent";

function navigationClass(isActive: boolean): string {
  return `${linkClass} ${
    isActive ? "bg-accent text-surface" : "text-muted hover:text-text"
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

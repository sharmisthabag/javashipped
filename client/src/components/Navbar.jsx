import { NavLink, Link } from "react-router-dom";
import { useAuth } from "../auth.jsx";

const links = [
  { to: "/", label: "Home" },
  { to: "/menu", label: "Menu" },
  { to: "/order", label: "Order" },
  { to: "/status", label: "Track" },
  { to: "/kitchen", label: "Kitchen" },
  { to: "/analytics", label: "Analytics" },
];

export default function Navbar() {
  const { staff, logout } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="brand-mark">J</span>
        <span>
          JavaShipped
          <small>Coffee delivery</small>
        </span>
      </Link>
      <nav aria-label="Main">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? "active" : "")}>
            {l.label}
          </NavLink>
        ))}
        {staff ? (
          <button type="button" className="nav-btn" onClick={logout}>Log out</button>
        ) : (
          <NavLink to="/login" className={({ isActive }) => (isActive ? "active" : "")}>Staff login</NavLink>
        )}
      </nav>
    </header>
  );
}

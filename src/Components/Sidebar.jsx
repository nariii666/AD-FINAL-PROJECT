import { Link } from "react-router-dom";
import "./Sidebar.css";

const links = [
  { label: "Marketplace", to: "/marketplace" },
  { label: "Community", to: "/community" },
  { label: "Profile", to: "/account/profile" },
  { label: "History", to: "/account/history" },
  { label: "Points", to: "/account/points" },
];

export default function Sidebar({ active = "Profile", onLogout }) {
  return (
    <aside className="account-sidebar" aria-label="Account navigation">
      <Link className="account-sidebar-brand" to="/" aria-label="Swapora home">
        SWAPORA
      </Link>
      <nav className="account-sidebar-nav">
        {links.map((link) => (
          <Link
            key={link.label}
            to={link.to}
            aria-current={active === link.label ? "page" : undefined}
            className={active === link.label ? "is-active" : undefined}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      {onLogout && (
        <button type="button" className="account-sidebar-logout" onClick={onLogout}>
          Log out
        </button>
      )}
    </aside>
  );
}

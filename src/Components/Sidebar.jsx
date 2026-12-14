import { Link } from "react-router-dom";
import siteLogo from "../logo.jpeg";
import "./Sidebar.css";

const links = [
  { label: "Home", to: "/home" },
  { label: "Marketplace", to: "/marketplace" },
  { label: "Community", to: "/community" },
  { label: "Profile", to: "/account/profile" },
  { label: "History", to: "/account/history" },
  { label: "Points", to: "/account/points" },
  { label: "Swaps", to: "/account/swaps" },
  { label: "Inbox", to: "/inbox" },
];

const guestLinks = [
  { label: "Home", to: "/home" },
  { label: "Sign in", to: "/sign-in" },
  { label: "Join Swapora", to: "/join" },
];

export default function Sidebar({ active = "Profile", onLogout }) {
  const visibleLinks = onLogout ? links : guestLinks;

  return (
    <aside className="account-sidebar" aria-label="Account navigation">
      <Link className="account-sidebar-brand" to="/home" aria-label="Swapora home">
        <img src={siteLogo} alt="Swapora" />
      </Link>
      <nav className="account-sidebar-nav" aria-label="Main navigation">
        {visibleLinks.map((link) => (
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

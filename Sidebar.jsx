import React from "react";
import "./Sidebar.css";

const links = [
  { label: "Profile", href: "#profile"},
  { label: "Points system", href: "#points"},
  { label: "Transactions", href: "#transactions"},
  { label: "Messages / Requests", href: "#messages"},
  { label: "Items", href: "#items" },
  { label: "Settings", href: "#settings"},
];

export default function Sidebar({ active = "Profile", onLogout = () => {} }) {
  return (
    <aside className="account-sidebar" aria-label="Account sidebar">
      <a className="sidebar-brand" href="/" aria-label="Swapora home">
        Swapora
      </a>

      <nav className="sidebar-nav" aria-label="Account navigation">
        {links.map(({ label, href}) => (
          <a
            className={`sidebar-link${active === label ? " is-active" : ""}`}
            href={href}
            key={label}
            aria-current={active === label ? "page" : undefined}
          >
            <span className="sidebar-icon" aria-hidden="true">{icon}</span>
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <button className="sidebar-logout" type="button" onClick={onLogout}>
        <span className="sidebar-icon" aria-hidden="true"></span>
        <span>Logout</span>
      </button>
    </aside>
  );
}

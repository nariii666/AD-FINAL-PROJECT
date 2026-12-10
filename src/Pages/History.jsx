import { useMemo, useState } from "react";
import Sidebar from "../Components/Sidebar";
import { Link } from "react-router-dom";
import "./History.css";

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;
const filters = [
  { value: "all", label: "All" },
  { value: "swapped", label: "Swapped" },
];

function formatCompletedAt(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function History({ transactions }) {
  const [activeFilter, setActiveFilter] = useState("all");
  const now = Date.now();

  const recentTransactions = useMemo(
    () =>
      transactions
        .filter((transaction) => {
          const completedAt = Date.parse(transaction.completedAt);
          return completedAt >= now - WEEK_IN_MS && completedAt <= now;
        })
        .sort(
          (first, second) =>
            Date.parse(second.completedAt) - Date.parse(first.completedAt),
        ),
    [transactions, now],
  );

  const visibleTransactions =
    activeFilter === "all"
      ? recentTransactions
      : recentTransactions.filter((transaction) => transaction.type === activeFilter);

  return (
    <div className="history-page">
      <Sidebar active="History" />
      <main className="history-content">
        <header className="history-header">
          <p className="history-eyebrow">Your Swapora activity</p>
          <h1>Item history</h1>
          <p>Items you swapped in the last 7 days.</p>
        </header>

        <section className="history-panel" aria-labelledby="history-list-heading">
          <div className="history-panel-heading">
            <div>
              <h2 id="history-list-heading">Recent transactions</h2>
              <p>{recentTransactions.length} {recentTransactions.length === 1 ? "item" : "items"} in the past week</p>
            </div>
            <div className="history-filters" aria-label="Filter transaction history">
              {filters.map((filter) => (
                <button
                  aria-pressed={activeFilter === filter.value}
                  className={activeFilter === filter.value ? "is-active" : ""}
                  key={filter.value}
                  onClick={() => setActiveFilter(filter.value)}
                  type="button"
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {visibleTransactions.length ? (
            <ul className="history-list">
              {visibleTransactions.map((transaction) => (
                <li className="history-entry" key={transaction.id}>
                  <span
                    className={`history-entry-icon history-entry-icon--${transaction.type}`}
                    aria-hidden="true"
                  >
                    ↔
                  </span>
                  <div className="history-entry-details">
                    <div className="history-entry-title">
                      <h3>{transaction.itemName}</h3>
                      <span className={`history-badge history-badge--${transaction.type}`}>
                        Swapped
                      </span>
                    </div>
                    <p>
                      Swapped with{" "}
                      <strong>{transaction.seller}</strong>
                    </p>
                    <time dateTime={transaction.completedAt}>
                      {formatCompletedAt(transaction.completedAt)}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="history-empty" role="status">
              <span aria-hidden="true">◷</span>
              <h3>No completed items this week</h3>
              <p>
                When you record an item as swapped from the marketplace, it will
                appear here for 7 days.
              </p>
              <Link to="/marketplace">Go to the marketplace</Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

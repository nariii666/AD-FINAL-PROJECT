import { useEffect, useMemo, useState } from "react";
import Sidebar from "../Components/Sidebar";
import { Link } from "react-router-dom";
import { getHistory } from "../api";
import "./History.css";

const filters = [
  { value: "all", label: "All time" },
  { value: "7", label: "Past 7 days" },
  { value: "30", label: "Past 30 days" },
];

function formatCompletedAt(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function History({ transactions: suppliedTransactions, onLogout }) {
  const [transactions, setTransactions] = useState(suppliedTransactions || []);
  const [loadError, setLoadError] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (suppliedTransactions) {
      setTransactions(suppliedTransactions);
      return undefined;
    }
    let active = true;
    getHistory()
      .then((records) => {
        if (active) {
          setTransactions(records
            .filter((record) => record.status === "completed")
            .map((record) => ({
              id: String(record.id),
              itemId: String(record.requested_item_id),
              itemName: record.requested_item,
              seller: record.owner_name,
              type: "swapped",
              completedAt: record.completed_at || record.updated_at || record.created_at,
            })));
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) setLoadError(error.message);
      });
    return () => {
      active = false;
    };
  }, [suppliedTransactions]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(intervalId);
  }, []);

  const visibleTransactions = useMemo(() => {
    const cutoff =
      activeFilter === "all"
        ? Number.NEGATIVE_INFINITY
        : now - Number(activeFilter) * 24 * 60 * 60 * 1000;
    return transactions
      .filter((transaction) => {
        const completedAt = Date.parse(transaction.completedAt);
        return Number.isFinite(completedAt) && completedAt >= cutoff && completedAt <= now;
      })
      .sort(
        (first, second) =>
          Date.parse(second.completedAt) - Date.parse(first.completedAt),
      );
  }, [transactions, activeFilter, now]);

  return (
    <div className="app-layout history-page">
      <Sidebar active="History" onLogout={onLogout} />
      <main className="history-content">
        <header className="history-header">
          <p className="history-eyebrow">Your Swapora activity</p>
          <h1>Item history</h1>
          <p>Review all your completed exchanges or narrow the list by date.</p>
        </header>

        <section className="history-panel" aria-labelledby="history-list-heading">
          {loadError && <p className="history-error" role="alert">{loadError}</p>}
          <div className="history-panel-heading">
            <div>
              <h2 id="history-list-heading">Recent transactions</h2>
              <p>{visibleTransactions.length} {visibleTransactions.length === 1 ? "transaction" : "transactions"} shown</p>
            </div>
            <div className="history-filters" role="group" aria-label="Filter transaction history by date">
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
              <h3>{transactions.length ? "No transactions in this period" : "No completed swaps yet"}</h3>
              <p>
                {transactions.length
                  ? "Choose a wider date range to view older swaps."
                  : "When you complete a swap, it will appear here."}
              </p>
              <Link to="/marketplace">Go to the marketplace</Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

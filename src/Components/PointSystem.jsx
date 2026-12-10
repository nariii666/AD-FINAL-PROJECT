import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { readTransactionHistory } from "../transactionHistory";
import "./PointsSystem.css";

const POINTS_STORAGE_KEY = "swapora-reward-redemptions";
const POINTS_PER_SWAP = 50;

function readRedemptions() {
  try {
    const saved = JSON.parse(localStorage.getItem(POINTS_STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function formatCompletedAt(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function PointSystem({ onLogout }) {
  const transactions = readTransactionHistory();
  const [redemptions, setRedemptions] = useState(readRedemptions);

  useEffect(() => {
    localStorage.setItem(POINTS_STORAGE_KEY, JSON.stringify(redemptions));
  }, [redemptions]);

  const earnedPoints = transactions.length * POINTS_PER_SWAP;
  const usedPoints = redemptions.reduce(
    (total, redemption) => total + Number(redemption.cost || 0),
    0,
  );
  const balance = Math.max(0, earnedPoints - usedPoints);

  const rewards = [
    { name: "Marketplace badge", description: "Add a supporter badge to your profile.", cost: 100 },
    { name: "Community boost", description: "Highlight one of your next listings.", cost: 250 },
    { name: "Swapora gift", description: "Redeem a special community gift.", cost: 500 },
  ];

  function redeemReward(reward) {
    if (balance < reward.cost) return;

    setRedemptions((current) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: reward.name,
        cost: reward.cost,
        redeemedAt: new Date().toISOString(),
      },
      ...current,
    ]);
  }

  return (
    <main className="points-page">
      <aside className="points-sidebar" aria-label="Account navigation">
        <Link className="brand" to="/" aria-label="Swapora home">
          SWAPORA
        </Link>
        <nav>
          <Link to="/marketplace">Marketplace</Link>
          <Link to="/community">Community</Link>
          <Link to="/account/history">History</Link>
          <Link to="/account/points" aria-current="page">Points</Link>
        </nav>
        <button type="button" onClick={onLogout}>Log out</button>
      </aside>

      <section className="points-content">
        <header className="points-header">
          <p className="points-eyebrow">Swapora rewards</p>
          <h1>Points</h1>
          <p>Earn points when you complete swaps and redeem rewards.</p>
        </header>

        <div className="points-summary" aria-label="Points summary">
          <div className="points-card points-total">
            <span className="points-card-label">Available balance</span>
            <strong>{balance}</strong>
            <span>Swapora points</span>
          </div>
          <div className="points-card">
            <span className="points-card-label">Points earned</span>
            <strong>{earnedPoints}</strong>
            <span>{transactions.length} completed {transactions.length === 1 ? "swap" : "swaps"}</span>
          </div>
          <div className="points-card">
            <span className="points-card-label">Points used</span>
            <strong>{usedPoints}</strong>
            <span>{redemptions.length} {redemptions.length === 1 ? "reward" : "rewards"} redeemed</span>
          </div>
        </div>

        <section className="points-section" aria-labelledby="rewards-heading">
          <h2 id="rewards-heading">Rewards</h2>
          <div className="points-reward-grid">
            {rewards.map((reward) => (
              <article className="points-reward-card" key={reward.name}>
                <span className="reward-star" aria-hidden="true">✦</span>
                <h3>{reward.name}</h3>
                <p>{reward.description}</p>
                <div className="reward-action">
                  <span>{reward.cost} points</span>
                  <button
                    type="button"
                    disabled={balance < reward.cost}
                    onClick={() => redeemReward(reward)}
                  >
                    Redeem
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="points-section" aria-labelledby="transactions-heading">
          <h2 id="transactions-heading">Points history</h2>
          {transactions.length || redemptions.length ? (
            <div className="transaction-scroll">
              <table className="transaction-table">
                <thead>
                  <tr>
                    <th>Activity</th>
                    <th>Date</th>
                    <th>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td>Completed swap: {transaction.itemName}</td>
                      <td>{formatCompletedAt(transaction.completedAt)}</td>
                      <td className="points-earned">+{POINTS_PER_SWAP}</td>
                    </tr>
                  ))}
                  {redemptions.map((redemption) => (
                    <tr key={redemption.id}>
                      <td>Redeemed reward: {redemption.name}</td>
                      <td>{formatCompletedAt(redemption.redeemedAt)}</td>
                      <td className="points-used">-{redemption.cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No points activity yet. Complete a swap to start earning.</p>
          )}
        </section>
      </section>
    </main>
  );
}

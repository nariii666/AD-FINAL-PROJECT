import React from "react";
import Sidebar from "../Components/Sidebar";
import "./PointsSystem.css";

const pointSummary = {
  total: 1000,
  expiring: 100,
  expirationDate: "December 31, 2026",
  redeemed: 450,
};

const rewards = [
  { name: "₱50 Swapora voucher", cost: 500, detail: "Use toward your next swap." },
  { name: "Priority item listing", cost: 800, detail: "Give one of your items extra visibility." },
  { name: "₱100 Swapora voucher", cost: 1000, detail: "Use toward your next swap." },
];

const waysToEarn = [
  { action: "Complete a swap", points: 100 },
  { action: "Upload an item", points: 25 },
  { action: "Complete your first exchange", points: 50 },
  { action: "Refer a friend", points: 100 },
  { action: "Receive a positive review", points: 100 },
];


const transactions = [
  { id: 1, description: "Completed a book swap", date: "November 28, 2026", type: "Earned", points: 100 },
  { id: 2, description: "Redeemed a Swapora voucher", date: "November 20, 2026", type: "Redeemed", points: -500 },
  { id: 3, description: "Uploaded a kitchen item", date: "November 15, 2026", type: "Earned", points: 25 },
];

export default function PointsSystem({ onLogout }) {
  return (
    <div className="points-page">
      <Sidebar active="Points system" onLogout={onLogout} />

      <main className="points-content">
        <header className="points-header">
          <p className="points-eyebrow">Your Swapora account</p>
          <h1>Points system</h1>
          <p>Earn points by sharing useful items, then redeem them for rewards.</p>
        </header>

        <section className="points-summary" aria-label="Points summary">
          <article className="points-card points-total">
            <span className="points-card-label">Total points</span>
            <strong>{pointSummary.total.toLocaleString()}</strong>
            <span>Available to redeem</span>
          </article>
          <article className="points-card">
            <span className="points-card-label">Points expiring</span>
            <strong>{pointSummary.expiring.toLocaleString()}</strong>
            <span>Expire on {pointSummary.expirationDate}</span>
          </article>
          <article className="points-card">
            <span className="points-card-label">Points redeemed</span>
            <strong>{pointSummary.redeemed.toLocaleString()}</strong>
            <span>Total redeemed so far</span>
          </article>
        </section>

        <section className="points-section" aria-labelledby="rewards-title">
          <p className="points-eyebrow">Use your points</p>
          <h2 id="rewards-title">Rewards</h2>
          <div className="points-reward-grid">
            {rewards.map((reward) => (
              <article className="points-reward-card" key={reward.name}>
                <span className="reward-star" aria-hidden="true">★</span>
                <h3>{reward.name}</h3>
                <p>{reward.detail}</p>
                <div className="reward-action">
                  <span>{reward.cost.toLocaleString()} points</span>
                  <button type="button" disabled={pointSummary.total < reward.cost}>Redeem</button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="points-section" aria-labelledby="earn-title">
          <p className="points-eyebrow">Grow your balance</p>
          <h2 id="earn-title">How to earn</h2>
          <ul className="earn-list">
            {waysToEarn.map((way) => (
              <li key={way.action}>
                <span>{way.action}</span>
                <strong>+{way.points} points</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className="points-section" aria-labelledby="transactions-title">
          <p className="points-eyebrow">Your activity</p>
          <h2 id="transactions-title">Transactions</h2>
          <div className="transaction-scroll">
            <table className="transaction-table">
              <thead>
                <tr><th scope="col">Transaction</th><th scope="col">Date</th><th scope="col">Type</th><th scope="col">Points</th></tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>{transaction.description}</td>
                    <td>{transaction.date}</td>
                    <td>{transaction.type}</td>
                    <td className={transaction.points > 0 ? "points-earned" : "points-used"}>
                      {transaction.points > 0 ? "+" : ""}{transaction.points.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

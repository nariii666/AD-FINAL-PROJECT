import { useCallback, useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import {
  getPoints,
  getPointsHistory,
  getRedemptions,
  getRewards,
  redeemReward as redeemRewardRequest,
} from "../api";
import "./PointsSystem.css";

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function PointSystem({ onLogout }) {
  const [points, setPoints] = useState({ balance: 0, completed: 0 });
  const [history, setHistory] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [error, setError] = useState("");
  const [busyReward, setBusyReward] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [nextPoints, nextHistory, nextRedemptions, nextRewards] = await Promise.all([
        getPoints(),
        getPointsHistory(),
        getRedemptions(),
        getRewards(),
      ]);
      setPoints(nextPoints);
      setHistory(nextHistory.filter((entry) => Number(entry.amount) >= 0));
      setRedemptions(nextRedemptions);
      setRewards(nextRewards);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function redeemReward(reward) {
    setBusyReward(reward.id);
    try {
      await redeemRewardRequest(reward.id);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyReward(null);
    }
  }

  const usedPoints = redemptions.reduce((total, entry) => total + Number(entry.cost || 0), 0);

  return (
    <div className="app-layout points-page">
      <Sidebar active="Points" onLogout={onLogout} />

      <main className="points-content">
        <header className="points-header">
          <p className="points-eyebrow">Swapora rewards</p>
          <h1>Points</h1>
          <p>Earn points when you complete swaps and redeem rewards.</p>
        </header>
        {error && <p className="points-storage-error" role="alert">{error}</p>}

        <div className="points-summary" aria-label="Points summary">
          <div className="points-card points-total">
            <span className="points-card-label">Available balance</span>
            <strong>{points.balance}</strong>
            <span>Swapora points</span>
          </div>
          <div className="points-card">
            <span className="points-card-label">Points earned</span>
            <strong>{history.reduce((sum, entry) => sum + Math.max(0, Number(entry.amount)), 0)}</strong>
            <span>{points.completed} completed swaps</span>
          </div>
          <div className="points-card">
            <span className="points-card-label">Points used</span>
            <strong>{usedPoints}</strong>
            <span>{redemptions.length} redeemed rewards</span>
          </div>
        </div>

        <section className="points-section" aria-labelledby="rewards-heading">
          <h2 id="rewards-heading">Rewards</h2>
          <div className="points-reward-grid">
            {rewards.map((reward) => (
              <article className="points-reward-card" key={reward.id}>
                <span className="reward-star" aria-hidden="true">✦</span>
                <h3>{reward.name}</h3>
                <p>Redeem this community reward with your Swapora points.</p>
                <div className="reward-action">
                  <span>{reward.cost} points</span>
                  <button
                    type="button"
                    disabled={points.balance < reward.cost || busyReward === reward.id}
                    onClick={() => redeemReward(reward)}
                  >
                    {busyReward === reward.id ? "Redeeming..." : "Redeem"}
                  </button>
                </div>
              </article>
            ))}
            {!rewards.length && !error && <p>No rewards are available right now.</p>}
          </div>
        </section>

        <section className="points-section" aria-labelledby="transactions-heading">
          <h2 id="transactions-heading">Points history</h2>
          {history.length || redemptions.length ? (
            <div className="transaction-scroll">
              <table className="transaction-table">
                <thead>
                  <tr><th>Activity</th><th>Date</th><th>Points</th></tr>
                </thead>
                <tbody>
                  {history.map((entry) => (
                    <tr key={`points-${entry.id}`}>
                      <td>{entry.reason}</td>
                      <td>{formatDate(entry.created_at)}</td>
                      <td className={entry.amount >= 0 ? "points-earned" : "points-used"}>
                        {entry.amount > 0 ? "+" : ""}{entry.amount}
                      </td>
                    </tr>
                  ))}
                  {redemptions.map((entry) => (
                    <tr key={`redemption-${entry.id}`}>
                      <td>Redeemed reward: {entry.name}</td>
                      <td>{formatDate(entry.created_at)}</td>
                      <td className="points-used">-{entry.cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No points activity yet. Complete a swap to start earning.</p>
          )}
        </section>
      </main>
    </div>
  );
}

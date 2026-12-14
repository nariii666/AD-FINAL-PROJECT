import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import { getSwaps, updateSwap } from "../api";
import Sidebar from "../Components/Sidebar";

export default function Swaps({ user, onLogout }) {
  const [swaps, setSwaps] = useState([]);
  const [error, setError] = useState("");
  const [busySwap, setBusySwap] = useState(null);
  const socketUrl = (process.env.REACT_APP_API_URL || "http://localhost:3001/api")
    .replace(/\/api\/?$/, "");

  const refresh = useCallback(async () => {
    try {
      setSwaps(await getSwaps());
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const socket = io(socketUrl, {
      auth: { token: localStorage.getItem("token") },
      reconnection: true,
    });
    socket.on("swap_updated", refresh);
    socket.on("new_exchange", refresh);
    return () => socket.disconnect();
  }, [refresh, socketUrl]);

  async function act(swap, action) {
    setBusySwap(String(swap.id));
    try {
      await updateSwap(swap.id, action);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusySwap(null);
    }
  }

  return (
    <div className="app-layout">
      <Sidebar active="Swaps" onLogout={onLogout} />
      <main className="mx-auto w-full max-w-5xl px-5 py-10">
        <p className="text-sm font-bold uppercase tracking-widest text-emerald-700">Exchange requests</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Your swaps</h1>
        <p className="mt-2 text-slate-600">Review offers and confirm completed exchanges.</p>
        {error && <p className="mt-5 rounded-lg bg-rose-100 p-3 text-rose-900" role="alert">{error}</p>}
        <div className="mt-7 space-y-4">
          {swaps.map((swap) => {
            const isOwner = String(user.id) === String(swap.owner_id);
            const isRequester = String(user.id) === String(swap.requester_id);
            const hasConfirmed = isRequester
              ? Boolean(swap.requester_confirmed)
              : Boolean(swap.owner_confirmed);
            const canCancelAccepted =
              !swap.requester_confirmed && !swap.owner_confirmed;
            return (
              <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={swap.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-emerald-700">{swap.status}</p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      {swap.offered_item} for {swap.requested_item}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                      {swap.requester_name} offers {swap.offered_item} to {swap.owner_name} for {swap.requested_item}.
                    </p>
                  </div>
                  <Link className="font-semibold text-emerald-700 underline" to={`/inbox/${isOwner ? swap.requester_id : swap.owner_id}`}>
                    Message member
                  </Link>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {swap.status === "pending" && isOwner && (
                    <>
                      <button className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50" disabled={busySwap === String(swap.id)} onClick={() => act(swap, "accept")} type="button">Accept</button>
                      <button className="rounded-lg border border-slate-300 px-4 py-2" disabled={busySwap === String(swap.id)} onClick={() => act(swap, "reject")} type="button">Reject</button>
                    </>
                  )}
                  {swap.status === "pending" && isRequester && (
                    <button className="rounded-lg border border-slate-300 px-4 py-2" disabled={busySwap === String(swap.id)} onClick={() => act(swap, "cancel")} type="button">Cancel request</button>
                  )}
                  {swap.status === "accepted" && !hasConfirmed && (
                    <button className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50" disabled={busySwap === String(swap.id)} onClick={() => act(swap, "confirm")} type="button">Confirm handoff</button>
                  )}
                  {swap.status === "accepted" && canCancelAccepted && (
                    <button className="rounded-lg border border-slate-300 px-4 py-2" disabled={busySwap === String(swap.id)} onClick={() => act(swap, "cancel")} type="button">Cancel swap</button>
                  )}
                </div>
              </article>
            );
          })}
          {!swaps.length && !error && (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
              No active swap requests. Browse items to make an offer.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

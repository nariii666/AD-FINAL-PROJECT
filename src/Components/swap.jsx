import { useState } from "react";

export default function Swap({ requestedItem = "", onSubmit, disabled = false }) {
  const [offeredItem, setOfferedItem] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  function submitProposal(event) {
    event.preventDefault();
    const itemName = offeredItem.trim();
    if (!itemName) {
      setError("Enter the item you would like to offer.");
      return;
    }
    if (typeof onSubmit !== "function") {
      setError("Swap proposals are unavailable right now. Please try again later.");
      return;
    }

    onSubmit({
      offeredItem: {
        title: itemName,
        description: details.trim(),
      },
      requestedItem,
    });
    setError("");
    setSent(true);
    setOfferedItem("");
    setDetails("");
  }

  return (
    <form
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      onSubmit={submitProposal}
      aria-labelledby="swap-heading"
    >
      <div className="mb-4">
        <p className="text-sm font-semibold text-emerald-700">Make an offer</p>
        <h2 id="swap-heading" className="mt-1 text-xl font-bold text-slate-900">
          Propose a swap
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {requestedItem
            ? `Tell the owner what you would offer for ${requestedItem}.`
            : "Tell the other person what item you would offer."}
        </p>
      </div>

      <label className="mb-3 block text-sm font-medium text-slate-700" htmlFor="swap-offered-item">
        Item you offer
        <input
          id="swap-offered-item"
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          maxLength={70}
          value={offeredItem}
          onChange={(event) => {
            setOfferedItem(event.target.value);
            setSent(false);
            setError("");
          }}
          required
          disabled={disabled}
          placeholder="e.g. Canvas tote"
        />
      </label>

      <label className="block text-sm font-medium text-slate-700" htmlFor="swap-details">
        Offer details (optional)
        <textarea
          id="swap-details"
          className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          maxLength={240}
          rows={3}
          value={details}
          onChange={(event) => {
            setDetails(event.target.value);
            setSent(false);
          }}
          disabled={disabled}
          placeholder="Mention its condition or anything the owner should know."
        />
      </label>

      {error && <p className="mt-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}
      {sent && <p className="mt-3 text-sm font-semibold text-emerald-800" role="status">Your proposal was sent in the chat.</p>}

      <button
        className="mt-4 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
        type="submit"
        disabled={disabled || !offeredItem.trim()}
      >
        Send swap proposal
      </button>
    </form>
  );
}

import { useState } from "react";

const initialItems = {
  offered: { title: "", description: "" },
  requested: { title: "", description: "" },
};

export default function Swap() {
  const [items, setItems] = useState(initialItems);
  const [decision, setDecision] = useState("");
  const [error, setError] = useState("");

  function updateItem(itemType, field, value) {
    setItems((current) => ({
      ...current,
      [itemType]: { ...current[itemType], [field]: value },
    }));
    setDecision("");
    setError("");
  }

  function acceptSwap() {
    if (!items.offered.title.trim() || !items.requested.title.trim()) {
      setError("Add both item names before accepting this swap.");
      return;
    }

    setError("");
    setDecision("Swap accepted.");
  }

  function rejectSwap() {
    setError("");
    setDecision("Swap rejected.");
  }

  return (
    <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="swap-heading">
      <div className="mb-5">
        <p className="text-sm font-semibold text-emerald-700">Make an exchange</p>
        <h2 id="swap-heading" className="mt-1 text-xl font-bold text-slate-900">Review a swap</h2>
        <p className="mt-1 text-sm text-slate-600">Add details for both items, then accept or reject the proposed exchange.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-xl" aria-hidden="true">↗</span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Your item</p>
              <h3 className="font-bold text-slate-900">Item you offer</h3>
            </div>
          </div>
          <label className="mb-3 block text-sm font-medium text-slate-700">
            Item name
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              maxLength={70}
              onChange={(event) => updateItem("offered", "title", event.target.value)}
              placeholder="e.g. Canvas tote"
              value={items.offered.title}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Item details
            <textarea
              className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              maxLength={240}
              onChange={(event) => updateItem("offered", "description", event.target.value)}
              placeholder="Describe its condition or anything the other person should know."
              rows={3}
              value={items.offered.description}
            />
          </label>
        </article>

        <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-xl" aria-hidden="true">↙</span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">In return</p>
              <h3 className="font-bold text-slate-900">Item you want</h3>
            </div>
          </div>
          <label className="mb-3 block text-sm font-medium text-slate-700">
            Item name
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              maxLength={70}
              onChange={(event) => updateItem("requested", "title", event.target.value)}
              placeholder="e.g. Ceramic dinnerware set"
              value={items.requested.title}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Item details
            <textarea
              className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              maxLength={240}
              onChange={(event) => updateItem("requested", "description", event.target.value)}
              placeholder="Describe the item you'd like to receive."
              rows={3}
              value={items.requested.description}
            />
          </label>
        </article>
      </div>

      {error && <p className="mt-4 text-sm font-medium text-rose-700" role="alert">{error}</p>}
      {decision && <p className="mt-4 text-sm font-semibold text-emerald-800" role="status">{decision}</p>}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          onClick={acceptSwap}
          type="button"
        >
          Accept swap
        </button>
        <button
          className="rounded-xl border border-rose-200 bg-white px-5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
          onClick={rejectSwap}
          type="button"
        >
          Reject swap
        </button>
      </div>
    </section>
  );
}
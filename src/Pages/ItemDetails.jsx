import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getItem } from "../api";
import { useMarketplace } from "../MarketplaceContext";
import { normalizeListing } from "../marketplaceData";
import Sidebar from "../Components/Sidebar";

export default function ItemDetails({ user, onSwapRequest, onLogout }) {
  const { id } = useParams();
  const { listings, loading, error } = useMarketplace();
  const [fetchedItem, setFetchedItem] = useState(null);
  const [itemError, setItemError] = useState("");
  const item = listings.find((listing) => listing.id === id) || fetchedItem;

  useEffect(() => {
    if (listings.some((listing) => listing.id === id)) return undefined;
    let active = true;
    getItem(id)
      .then((record) => {
        if (active) setFetchedItem(normalizeListing(record));
      })
      .catch((requestError) => {
        if (active) setItemError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [id, listings]);

  function handleSwapRequest() {
    onSwapRequest?.(item);
  }

  if ((loading || (!item && !itemError)) && !item) {
    return (
      <div className="app-layout">
        <Sidebar active="Marketplace" onLogout={user ? onLogout : undefined} />
        <main className="mx-auto max-w-3xl px-6 py-16" role="status">Loading item…</main>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="app-layout">
        <Sidebar active="Marketplace" onLogout={user ? onLogout : undefined} />
        <main className="mx-auto max-w-3xl px-6 py-16">
          <h1 className="text-3xl font-bold text-slate-900">Item not found</h1>
          <p className="mt-2 text-slate-600">This item may have been removed or the link may be incorrect.</p>
          <p className="mt-2 text-slate-600">{itemError || error}</p>
          <Link className="mt-5 inline-block font-semibold text-emerald-700 underline" to="/home">Back to browse items</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <Sidebar active="Marketplace" onLogout={user ? onLogout : undefined} />
      <main className="min-h-screen bg-[#f7f8f5] text-slate-800">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav className="mb-6 text-sm text-slate-500" aria-label="Breadcrumb">
          <Link className="hover:text-emerald-700" to="/home">Home</Link>
          <span aria-hidden="true"> / </span>
          <span>{item.name}</span>
        </nav>

        <article className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2 md:p-8">
          <section aria-label="Item photos">
            <div className="grid min-h-72 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-100 to-amber-100 text-8xl">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.photoDescription || item.name}
                  className="h-full min-h-72 w-full object-cover"
                />
              ) : (
                <span role="img" aria-label={item.name}>{item.emoji}</span>
              )}
            </div>
            <div className="mt-3 flex gap-2" aria-label="More item photos">
              {item.images.slice(1).map((image, index) => (
                <span className="grid h-16 w-16 place-items-center rounded-xl bg-slate-100 text-3xl" key={`${image}-${index}`} role="img" aria-label={`Item photo ${index + 2}`}>
                  {image}
                </span>
              ))}
            </div>
          </section>

          <section>
            <p className="text-sm font-semibold text-emerald-700">{item.category}</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">{item.name}</h1>
            <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">{item.condition}</p>
            <p className="mt-4 text-sm text-slate-600">
              Shared by <Link className="font-semibold text-emerald-700" to={`/account/profile/${item.ownerId}`}>{item.owner}</Link>
              <span aria-hidden="true"> · </span>{item.location}
            </p>
            <p className="mt-1 text-sm text-slate-500">{item.posted}</p>

            <h2 className="mt-7 text-lg font-bold text-slate-900">About this item</h2>
            <p className="mt-2 leading-relaxed text-slate-600">{item.description}</p>

            <h2 className="mt-6 text-lg font-bold text-slate-900">What the owner is looking for</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {item.wantedInExchange.map((offer) => (
                <li className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700" key={offer}>{offer}</li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
                type="button"
                onClick={handleSwapRequest}
                aria-label={`Request to swap ${item.name} with ${item.owner}`}
                disabled={
                  item.status !== "available" ||
                  String(item.ownerId) === String(user?.id)
                }
              >
                {item.status !== "available"
                  ? "Already swapped"
                  : String(item.ownerId) === String(user?.id)
                    ? "Your listing"
                    : "Available for swap"}
              </button>
              <Link className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50" to="/marketplace">
                Explore more items
              </Link>
            </div>
          </section>
        </article>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6" aria-labelledby="owner-heading">
          <h2 className="text-lg font-bold text-slate-900" id="owner-heading">About the owner</h2>
          <p className="mt-2 text-slate-600">{item.owner} is sharing items with the Swapora community.</p>
          <Link className="mt-3 inline-block font-semibold text-emerald-700 underline" to={`/account/profile/${item.ownerId}`}>View profile</Link>
        </section>

        <section className="mt-6 rounded-2xl bg-amber-50 p-6" aria-labelledby="safety-heading">
          <h2 className="font-bold text-amber-950" id="safety-heading">Exchange thoughtfully</h2>
          <p className="mt-2 text-amber-900/80">
            Agree on the item and meet in a public place before arranging your exchange.
          </p>
        </section>
      </div>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        Swapora — share more, waste less.
      </footer>
      </main>
    </div>
  );
}

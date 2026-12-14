import { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AddPage from "./Pages/AddPage";
import Exchange from "./Components/browseexchange";
import Inbox from "./Components/inbox";
import NotificationFeed, { NotificationProvider } from "./Components/feeds";
import PointsSystem from "./Components/PointSystem";
import Sidebar from "./Components/Sidebar";
import History from "./Pages/History";
import ItemDetails from "./Pages/ItemDetails";
import Login from "./Pages/login";
import SwaporaHome from "./Components/homepage";
import Profile from "./Pages/Profile";
import Register from "./Pages/register";
import Swaps from "./Pages/Swaps";
import { MarketplaceProvider, useMarketplace } from "./MarketplaceContext";
import { createExchange, getCurrentUser, login, logout, register } from "./api";

function NotFound({ onLogout }) {
  return (
    <div className="app-layout">
      <Sidebar active="" onLogout={onLogout} />
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-emerald-700">404</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">That page wandered off.</h1>
        <p className="mt-3 text-slate-600">Try heading back to the community marketplace.</p>
        <Link className="mt-6 inline-flex rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white" to="/home">
          Back to Swapora
        </Link>
      </main>
    </div>
  );
}

function AppRoutes({ user, onLogin, onRegister, onLogout, onUserUpdate }) {
  const { listings, error: listingError, refreshListings } = useMarketplace();
  const [pendingItem, setPendingItem] = useState(null);
  const [offeredItemId, setOfferedItemId] = useState("");
  const [swapError, setSwapError] = useState("");
  const navigate = useNavigate();

  function requestSwap(product) {
    if (!user) {
      navigate("/sign-in");
      return;
    }
    const ownerId = product.ownerId || product.owner_id;
    if (!ownerId || String(ownerId) === String(user.id)) {
      setSwapError("This listing cannot be requested for a swap.");
      return;
    }
    setPendingItem({ ...product, ownerId });
    setOfferedItemId("");
    setSwapError("");
  }

  async function submitSwap(event) {
    event.preventDefault();
    if (!pendingItem || !offeredItemId) return;
    try {
      await createExchange(offeredItemId, pendingItem.id);
      setPendingItem(null);
      setSwapError("");
      navigate("/account/swaps");
    } catch (error) {
      setSwapError(error.message);
    }
  }

  const ownItems = listings.filter(
    (item) => String(item.ownerId) === String(user?.id) && item.status === "available",
  );
  const protectedPage = (element) =>
    user ? element : <Navigate to="/sign-in" replace />;

  return (
    <>
      {user && <NotificationFeed />}
      {listingError && (
        <p className="fixed bottom-4 left-4 z-50 max-w-sm rounded-lg bg-rose-800 px-4 py-3 text-sm font-semibold text-white shadow-lg" role="alert">
          Marketplace data could not be loaded: {listingError}
        </p>
      )}
      <Routes>
        <Route path="/" element={user ? <Navigate to="/marketplace" replace /> : <Login onLogin={onLogin} onRegister={() => navigate("/join")} />} />
        <Route path="/sign-in" element={user ? <Navigate to="/marketplace" replace /> : <Login onLogin={onLogin} onRegister={() => navigate("/join")} />} />
        <Route path="/join" element={user ? <Navigate to="/marketplace" replace /> : <Register onRegister={onRegister} onLogin={() => navigate("/sign-in")} />} />
        <Route
          path="/home"
          element={
            <SwaporaHome
              items={listings}
              transactions={[]}
              isAuthenticated={Boolean(user)}
              onLogout={onLogout}
            />
          }
        />
        <Route path="/community" element={protectedPage(<Exchange username={user?.name} onSwapRequest={requestSwap} onLogout={onLogout} />)} />
        <Route
          path="/marketplace"
          element={protectedPage(
            <AddPage
              username={user?.name}
              userId={user?.id}
              onLogout={onLogout}
              onSwapRequest={requestSwap}
              onItemPosted={refreshListings}
            />,
          )}
        />
        <Route path="/items/:id" element={<ItemDetails user={user} onSwapRequest={requestSwap} onLogout={onLogout} />} />
        <Route path="/account/profile" element={protectedPage(<Profile user={user} onUserUpdate={onUserUpdate} onLogout={onLogout} />)} />
        <Route path="/account/profile/:userId" element={protectedPage(<Profile user={user} onUserUpdate={onUserUpdate} onLogout={onLogout} />)} />
        <Route path="/inbox" element={protectedPage(<Inbox user={user} onLogout={onLogout} />)} />
        <Route path="/inbox/:peerId" element={protectedPage(<Inbox user={user} onLogout={onLogout} />)} />
        <Route path="/account/points" element={protectedPage(<PointsSystem onLogout={onLogout} />)} />
        <Route path="/account/history" element={protectedPage(<History onLogout={onLogout} />)} />
        <Route path="/account/swaps" element={protectedPage(<Swaps user={user} onLogout={onLogout} />)} />
        <Route path="/browse" element={<Navigate to="/home" replace />} />
        <Route path="*" element={<NotFound onLogout={user ? onLogout : undefined} />} />
      </Routes>
      {pendingItem && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4">
          <form className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl" onSubmit={submitSwap}>
            <h2 className="text-xl font-bold text-slate-900">Offer an item for {pendingItem.name}</h2>
            <p className="mt-2 text-sm text-slate-600">Choose one of your available listings to make an exchange request.</p>
            <label className="mt-5 block text-sm font-semibold text-slate-700" htmlFor="offered-item">
              Your item
              <select
                id="offered-item"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={offeredItemId}
                onChange={(event) => setOfferedItemId(event.target.value)}
                required
              >
                <option value="">Select an item</option>
                {ownItems.map((item) => (
                  <option value={item.id} key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            {!ownItems.length && <p className="mt-3 text-sm text-rose-700">Post an item before requesting a swap.</p>}
            {swapError && <p className="mt-3 text-sm text-rose-700" role="alert">{swapError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button className="rounded-lg border border-slate-300 px-4 py-2" type="button" onClick={() => setPendingItem(null)}>
                Cancel
              </button>
              <button className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50" type="submit" disabled={!offeredItemId}>
                Send request
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(localStorage.getItem("token")));
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) return undefined;
    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((error) => {
        if (active) {
          setAuthError(error.message);
          logout();
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(credentials) {
    const currentUser = await login(credentials);
    setAuthError("");
    setUser(currentUser);
  }

  async function handleRegister(details) {
    await register(details);
    await handleLogin({ email: details.email, password: details.password });
  }

  function handleLogout() {
    logout();
    setUser(null);
  }

  if (authLoading) {
    return <main className="grid min-h-screen place-items-center text-slate-600">Connecting to Swapora…</main>;
  }

  return (
    <MarketplaceProvider user={user}>
      {user ? (
        <NotificationProvider user={user}>
          <AppRoutes user={user} onLogin={handleLogin} onRegister={handleRegister} onLogout={handleLogout} onUserUpdate={setUser} />
        </NotificationProvider>
      ) : (
        <>
          {authError && <p className="fixed bottom-4 left-4 z-50 rounded-lg bg-amber-100 px-4 py-3 text-sm text-amber-950" role="status">{authError}</p>}
          <AppRoutes user={null} onLogin={handleLogin} onRegister={handleRegister} onLogout={handleLogout} onUserUpdate={setUser} />
        </>
      )}
    </MarketplaceProvider>
  );
}

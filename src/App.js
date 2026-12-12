import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AddPage from "./Pages/AddPage";
import Exchange from "./Components/browseexchange";
import ItemDetails from "./Pages/ItemDetails";
import Login from "./Pages/login";
import SwaporaHome from "./Pages/homepage";
import PointsSystem from "./Components/PointSystem";
import Profile from "./Pages/Profile";
import Register from "./Pages/register";
import History from "./Pages/History";
import Inbox from "./Components/inbox";
import { MarketplaceProvider, useMarketplace } from "./MarketplaceContext";
import NotificationFeed, {
  NotificationProvider,
  useNotifications,
} from "./Components/feeds";
import {
  readTransactionHistory,
  saveTransactionHistory,
} from "./transactionHistory";

function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-emerald-700">404</p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">That page wandered off.</h1>
      <p className="mt-3 text-slate-600">Try heading back to the community marketplace.</p>
      <Link className="mt-6 inline-flex rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white" to="/">
        Back to Swapora
      </Link>
    </main>
  );
}

function AppRoutes({ username, setUsername }) {
  const [transactions, setTransactions] = useState(() => readTransactionHistory(username));
  const [transactionStorageError, setTransactionStorageError] = useState(false);
  const { addNotification } = useNotifications();
  const { listings, updateListing } = useMarketplace();
  const navigate = useNavigate();

  useEffect(() => {
    setTransactionStorageError(!saveTransactionHistory(transactions, username));
  }, [transactions, username]);

  const completedItems = useMemo(
    () => Object.fromEntries(transactions.map((transaction) => [transaction.itemId, transaction.type])),
    [transactions],
  );

  function recordTransaction(product, type) {
    if (type !== "swapped") return;
    if (transactions.some((entry) => entry.itemId === String(product.id))) return;
    if (product.status === "swapped") return;

    const transaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      itemId: String(product.id),
      itemName: product.name,
      seller: product.seller || product.owner,
      type,
      completedAt: new Date().toISOString(),
    };

    setTransactions((current) => {
      if (current.some((entry) => entry.itemId === transaction.itemId)) return current;
      return [transaction, ...current];
    });
    updateListing(product.id, (listing) => ({
      ...listing,
      status: "swapped",
      exchangeStatus: "swapped",
    }));
    addNotification("swapped", product, {
      actor: username,
      recipient: username,
    });
  }

  function requestSwap(product, offer = {}) {
    const owner = product.seller || product.owner;
    if (!owner || owner === username) return;
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    addNotification("swap_requested", product, {
      actor: username,
      recipient: owner,
      requestId,
    });
    navigate(`/inbox/${encodeURIComponent(owner)}`, {
      state: {
        swapRequested: true,
        itemName: product.name || product.item,
        owner,
        requestId,
        requestedBy: username,
        offeredItem: offer.offeredItem,
      },
    });
  }

  function signIn(name) {
    const nextUsername = String(name || "seller").trim() || "seller";
    localStorage.setItem("swapora-user", nextUsername);
    setUsername(nextUsername);
    navigate("/marketplace");
  }

  function signOut() {
    localStorage.removeItem("swapora-user");
    setUsername("seller");
    navigate("/sign-in");
  }

  return (
    <>
      <NotificationFeed />
      <Routes>
        <Route
          path="/"
          element={
            <SwaporaHome
              transactions={transactions}
              items={listings}
              username={username}
              isAuthenticated={Boolean(localStorage.getItem("swapora-user"))}
              onLogout={signOut}
            />
          }
        />
        <Route path="/community" element={<Exchange username={username} onSwapRequest={requestSwap} />} />
        <Route
          path="/marketplace"
          element={
            <AddPage
              username={username}
              onLogout={signOut}
              onRecordTransaction={recordTransaction}
              onSwapRequest={requestSwap}
              onItemPosted={(product) => addNotification("posted", product)}
              completedItems={completedItems}
            />
          }
        />
        <Route path="/items/:id" element={<ItemDetails onSwapRequest={requestSwap} />} />
        <Route path="/account/profile" element={<Profile />} />
        <Route path="/account/profile/:username" element={<Profile />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/inbox/:username" element={<Inbox />} />
        <Route path="/account/points" element={<PointsSystem transactions={transactions} onLogout={signOut} />} />
        <Route path="/account/history" element={<History transactions={transactions} />} />
        <Route path="/sign-in" element={<Login onLogin={signIn} onRegister={() => navigate("/join")} />} />
        <Route path="/join" element={<Register onRegister={signIn} onLogin={() => navigate("/sign-in")} />} />
        <Route path="/browse" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {transactionStorageError && (
        <p
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg bg-rose-800 px-4 py-3 text-sm font-semibold text-white shadow-lg"
          role="alert"
        >
          Transaction history could not be saved in this browser.
        </p>
      )}
    </>
  );
}

export default function App() {
  const [username, setUsername] = useState(
    () => localStorage.getItem("swapora-user") || "seller",
  );

  return (
    <MarketplaceProvider>
      <NotificationProvider key={username} username={username}>
        <AppRoutes
          key={username}
          username={username}
          setUsername={setUsername}
        />
      </NotificationProvider>
    </MarketplaceProvider>
  );
}

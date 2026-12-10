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

function AppRoutes() {
  const [username, setUsername] = useState(() => localStorage.getItem("swapora-user") || "seller");
  const [transactions, setTransactions] = useState(readTransactionHistory);
  const { addNotification } = useNotifications();
  const navigate = useNavigate();

  useEffect(() => {
    saveTransactionHistory(transactions);
  }, [transactions]);

  const completedItems = useMemo(
    () => Object.fromEntries(transactions.map((transaction) => [transaction.itemId, transaction.type])),
    [transactions],
  );

  function recordTransaction(product, type) {
    if (type !== "swapped") return;
    if (transactions.some((entry) => entry.itemId === String(product.id))) return;

    const transaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      itemId: String(product.id),
      itemName: product.name,
      seller: product.seller,
      type,
      completedAt: new Date().toISOString(),
    };

    setTransactions((current) => {
      if (current.some((entry) => entry.itemId === transaction.itemId)) return current;
      return [transaction, ...current];
    });
    addNotification("swapped", product);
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
              username={username}
              isAuthenticated={Boolean(localStorage.getItem("swapora-user"))}
              onLogout={signOut}
            />
          }
        />
        <Route path="/community" element={<Exchange />} />
        <Route
          path="/marketplace"
          element={
            <AddPage
              username={username}
              onLogout={signOut}
              onRecordTransaction={recordTransaction}
              onItemPosted={(product) => addNotification("posted", product)}
              completedItems={completedItems}
            />
          }
        />
        <Route path="/items/:id" element={<ItemDetails />} />
        <Route path="/account/profile" element={<Profile />} />
        <Route path="/account/points" element={<PointsSystem onLogout={signOut} />} />
        <Route path="/account/history" element={<History transactions={transactions} />} />
        <Route path="/sign-in" element={<Login onLogin={signIn} onRegister={() => navigate("/join")} />} />
        <Route path="/join" element={<Register onRegister={signIn} onLogin={() => navigate("/sign-in")} />} />
        <Route path="/browse" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <NotificationProvider>
      <AppRoutes />
    </NotificationProvider>
  );
}

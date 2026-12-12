import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useNotifications } from "./feeds";
import Swap from "./swap";

const STORAGE_KEY = "swapora-inbox";

function makeConversationKey(first, second) {
  return JSON.stringify(
    [first.trim().toLowerCase(), second.trim().toLowerCase()].sort(),
  );
}

function readConversations() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([key, messages]) =>
          typeof key === "string" &&
          Array.isArray(messages) &&
          messages.every(
            (message) =>
              message &&
              typeof message.id === "string" &&
              typeof message.sender === "string" &&
              typeof message.text === "string" &&
              typeof message.createdAt === "string" &&
              !Number.isNaN(Date.parse(message.createdAt)),
          ),
      ),
    );
  } catch {
    return {};
  }
}

function conversationParticipants(key) {
  try {
    const participants = JSON.parse(key);
    return Array.isArray(participants) ? participants : [];
  } catch {
    return key.split("|");
  }
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function Inbox() {
  const { username } = useParams();
  const location = useLocation();
  const currentUser = localStorage.getItem("swapora-user")?.trim() || "seller";
  const { addNotification } = useNotifications();
  const [conversations, setConversations] = useState(readConversations);
  const [draft, setDraft] = useState("");
  const [activeUser, setActiveUser] = useState(username || "");
  const [storageError, setStorageError] = useState(false);

  const owner = activeUser || "";
  const conversationId = owner ? makeConversationKey(currentUser, owner) : "";
  const conversationKey = conversations[conversationId]
    ? conversationId
    : conversations[[currentUser, owner].sort((a, b) => a.localeCompare(b)).join("|")]
      ? [currentUser, owner].sort((a, b) => a.localeCompare(b)).join("|")
      : conversationId;
  const messages = conversationKey ? conversations[conversationKey] || [] : [];
  const routeItemName =
    location.state?.swapRequested &&
    username &&
    owner.toLowerCase() === username.toLowerCase()
      ? location.state.itemName
      : "";
  const threadItemName =
    routeItemName || messages.find((message) => message.itemName)?.itemName || "";

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
      setStorageError(false);
    } catch (error) {
      console.error("Could not save Swapora messages.", error);
      setStorageError(true);
    }
  }, [conversations]);

  useEffect(() => {
    if (username) setActiveUser(username);
  }, [username]);

  useEffect(() => {
    const routeOwner = username || "";
    if (
      location.state?.swapRequested &&
      owner &&
      owner.toLowerCase() === routeOwner.toLowerCase() &&
      conversationKey &&
      !conversations[conversationKey]?.some(
        (message) => message.requestId === location.state.requestId,
      )
    ) {
      const systemMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sender: "system",
        text: `${location.state.requestedBy || "A member"} is interested in swapping for "${location.state.itemName}".`,
        itemName: location.state.itemName,
        requestId: location.state.requestId,
        createdAt: new Date().toISOString(),
      };
      setConversations((current) => ({
        ...current,
        [conversationKey]: [...(current[conversationKey] || []), systemMessage],
      }));
    }
  }, [conversationKey, conversations, location.state, owner, username]);

  useEffect(() => {
    function syncConversations(event) {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const updated = JSON.parse(event.newValue);
        if (updated && typeof updated === "object" && !Array.isArray(updated)) {
          setConversations(updated);
        }
      } catch (error) {
        console.error("Could not refresh Swapora messages.", error);
      }
    }
    window.addEventListener("storage", syncConversations);
    return () => window.removeEventListener("storage", syncConversations);
  }, []);

  const conversationUsers = useMemo(
    () =>
      Array.from(
        new Set(
          Object.entries(conversations).flatMap(([key, conversation]) => {
            if (!conversation.length) return [];
            return conversationParticipants(key)
              .filter(
                (participant) =>
                  participant.toLowerCase() !== currentUser.trim().toLowerCase(),
              );
          }),
        ),
      ).sort(),
    [conversations, currentUser],
  );

  function sendMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !owner) return;

    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sender: currentUser,
      text,
      createdAt: new Date().toISOString(),
    };
    setConversations((current) => ({
      ...current,
      [conversationKey]: [...(current[conversationKey] || []), message],
    }));
    addNotification(
      "message",
      { name: owner, seller: owner },
      { actor: currentUser, recipient: owner, messageText: text },
    );
    setDraft("");
  }

  function sendProposal({ offeredItem, requestedItem }) {
    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sender: currentUser,
      type: "swap_proposal",
      offeredItem,
      requestedItem,
      text: `I’d like to offer ${offeredItem.title}${offeredItem.description ? ` — ${offeredItem.description}` : ""} for ${requestedItem || "your item"}.`,
      createdAt: new Date().toISOString(),
    };
    setConversations((current) => ({
      ...current,
      [conversationKey]: [...(current[conversationKey] || []), message],
    }));
    addNotification(
      "message",
      { name: owner, seller: owner },
      { actor: currentUser, recipient: owner, messageText: message.text },
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="text-2xl font-extrabold text-emerald-800">
            Swapora<span className="text-emerald-500">.</span>
          </Link>
          <Link to="/community" className="text-sm font-semibold text-emerald-700">
            Back to community
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl px-4 py-8 sm:px-6 md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-l-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <h1 className="text-lg font-bold text-slate-900">Inbox</h1>
          </div>
          <div className="divide-y divide-slate-100">
            {owner && (
              <button
                type="button"
                className="flex w-full items-center gap-3 bg-emerald-50 px-5 py-4 text-left"
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                  {owner.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <strong className="block truncate text-sm text-slate-900">{owner}</strong>
                  <span className="text-xs text-slate-500">Swap conversation</span>
                </span>
              </button>
            )}
            {conversationUsers
              .filter((user) => user.toLowerCase() !== owner.toLowerCase())
              .map((user) => (
                <button
                  key={user}
                  type="button"
                  onClick={() => setActiveUser(user)}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-slate-50"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-200 text-sm font-bold text-slate-700">
                    {user.charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate text-sm font-semibold text-slate-800">{user}</span>
                </button>
              ))}
            {!owner && conversationUsers.length === 0 && (
              <p className="px-5 py-6 text-sm text-slate-500">
                Open an item with "Available for swap" to start a chat.
              </p>
            )}
          </div>
        </aside>

        <section className="flex min-h-[520px] flex-col rounded-r-2xl border border-l-0 border-slate-200 bg-white">
          {owner ? (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                  {owner.charAt(0).toUpperCase()}
                </span>
                <div>
                  <h2 className="font-bold text-slate-900">{owner}</h2>
                  {location.state?.itemName && (
                    <p className="text-xs text-slate-500">About: {location.state.itemName}</p>
                  )}
                </div>
              </div>

              {storageError && (
                <p className="m-4 rounded-lg bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800" role="alert">
                  Messages could not be saved in this browser.
                </p>
              )}

              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5" aria-live="polite">
                {messages.length === 0 ? (
                  <p className="mx-auto max-w-sm rounded-xl bg-slate-50 px-4 py-3 text-center text-sm text-slate-500">
                    Send a message to start arranging your swap.
                  </p>
                ) : (
                  messages.map((message) => {
                    if (message.sender === "system") {
                      return (
                        <p
                          key={message.id}
                          className="mx-auto max-w-sm rounded-full bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-800"
                        >
                          {message.text}
                        </p>
                      );
                    }
                    const isMine = message.sender === currentUser;
                    return (
                      <div
                        key={message.id}
                        className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                            isMine
                              ? "rounded-br-sm bg-emerald-700 text-white"
                              : "rounded-bl-sm bg-slate-100 text-slate-800"
                          }`}
                        >
                          <p className="text-sm">{message.text}</p>
                          <time
                            dateTime={message.createdAt}
                            className={`mt-1 block text-[10px] ${isMine ? "text-emerald-100" : "text-slate-500"}`}
                          >
                            {formatTime(message.createdAt)}
                          </time>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <details className="border-t border-slate-100 px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold text-emerald-800">
                  Propose a swap
                </summary>
                <div className="pt-3">
                  <Swap
                    requestedItem={threadItemName}
                    onSubmit={sendProposal}
                  />
                </div>
              </details>

              <form onSubmit={sendMessage} className="flex gap-2 border-t border-slate-100 p-4">
                <label className="sr-only" htmlFor="chat-message">
                  Message {owner}
                </label>
                <input
                  id="chat-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="grid flex-1 place-items-center px-6 text-center">
              <div>
                <p className="text-xl font-bold text-slate-900">Choose a conversation</p>
                <p className="mt-2 text-sm text-slate-500">
                  Select an item owner to start chatting.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { getNotifications, readAllNotifications, readNotification } from "../api";
import "./feedsnofs.css";

const STORAGE_KEY_PREFIX = "swapora-notifications-v2:";
const NotificationContext = createContext(null);

function storageKey(username) {
  return `${STORAGE_KEY_PREFIX}${encodeURIComponent(
    String(username || "seller").trim().toLowerCase(),
  )}`;
}

function isValidNotification(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    ["posted", "swapped", "swap_requested", "message", "new_item", "points", "swap_complete", "exchange", "swap"].includes(value.type) &&
    typeof value.itemName === "string" &&
    typeof value.seller === "string" &&
    typeof value.actor === "string" &&
    typeof value.recipient === "string" &&
    typeof value.createdAt === "string" &&
    !Number.isNaN(Date.parse(value.createdAt)) &&
    Array.isArray(value.readBy) &&
    Array.isArray(value.dismissedBy)
  );
}

export function readNotifications(username = "seller") {
  try {
    const stored = localStorage.getItem(storageKey(username));
    if (!stored) return [];

    const records = JSON.parse(stored);
    if (!Array.isArray(records)) {
      throw new TypeError("Saved notifications must be an array.");
    }

    const validRecords = records.filter(isValidNotification);
    if (validRecords.length !== records.length) {
      console.error("Some invalid Swapora notifications were ignored.");
    }
    return validRecords;
  } catch (error) {
    console.error("Could not load Swapora notifications.", error);
    return [];
  }
}

export function saveNotifications(notifications, username = "seller") {
  try {
    localStorage.setItem(storageKey(username), JSON.stringify(notifications));
    return true;
  } catch (error) {
    console.error("Could not save Swapora notifications.", error);
    return false;
  }
}

function normalizeNotification(record, userId, username) {
  const isMessage = record.type === "message";
  const isExchange = ["exchange", "swap"].includes(record.type);
  const actorId = isMessage
    ? record.actor_id
    : isExchange
      ? String(record.requester_id) === String(userId)
        ? record.owner_id
        : record.requester_id
      : null;
  const actor = isMessage
    ? record.actor_name || "Swapora member"
    : isExchange
      ? String(record.requester_id) === String(userId)
        ? record.owner_name
        : record.requester_name
      : record.actor_item_owner_name || "Swapora";
  const recipient = isExchange
    ? String(record.requester_id) === String(userId)
      ? record.owner_name
      : record.requester_name
    : username;
  return {
    ...record,
    id: String(record.id),
    itemName: record.item_name || record.title || record.message || "Swapora update",
    notificationTitle: record.title || "Swapora update",
    notificationText: record.message || "",
    messageText: isMessage && record.message?.startsWith(`${actor}: `)
      ? record.message.slice(actor.length + 2)
      : isMessage ? record.message : "",
    actor,
    actorId: actorId == null ? null : String(actorId),
    recipient,
    createdAt: record.created_at,
    readBy: record.is_read ? [String(userId)] : [],
    dismissedBy: [],
  };
}

export function NotificationProvider({ children, user }) {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState("");
  const username = user.name;
  const userId = user.id;
  const account = String(userId);
  const socketUrl = (process.env.REACT_APP_API_URL || "http://localhost:3001/api")
    .replace(/\/api\/?$/, "");

  const refresh = useCallback(async () => {
    try {
      const records = await getNotifications();
      setNotifications(records.map((record) => normalizeNotification(record, userId, username)));
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [userId, username]);

  useEffect(() => {
    refresh();
    const socket = io(socketUrl, {
      auth: { token: localStorage.getItem("token") },
      reconnection: true,
    });
    socket.on("notification", refresh);
    socket.on("notifications_updated", refresh);
    return () => socket.disconnect();
  }, [refresh, socketUrl]);

  const markRead = useCallback(async (id) => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === String(id) ? { ...notification, readBy: [account] } : notification,
      ),
    );
    try {
      await readNotification(id);
    } catch (requestError) {
      setError(requestError.message);
      refresh();
    }
  }, [account, refresh]);

  const clearNotifications = useCallback(async () => {
    try {
      await readAllNotifications();
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [refresh]);

  const unreadCount = notifications.filter(
    (notification) => !notification.readBy.includes(account),
  ).length;

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, username, account, markRead, clearNotifications }}
    >
      {children}
      {error && (
        <p className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg bg-rose-800 px-4 py-3 text-sm font-semibold text-white shadow-lg" role="alert">
          Notifications could not be refreshed: {error}
        </p>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider.");
  }
  return context;
}

function notificationMessage(notification) {
  if (["new_item", "swap_complete", "points"].includes(notification.type)) {
    return notification.notificationText || notification.itemName;
  }
  if (notification.type === "message") {
    return `New message from ${notification.actor}: ${notification.messageText || notification.itemName}`;
  }
  return `${notification.itemName}`;
}

function formatNotificationTime(createdAt) {
  const timestamp = new Date(createdAt);
  return timestamp.toLocaleString(undefined, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

export default function NotificationFeed() {
  const { notifications, unreadCount, account, markRead, clearNotifications } =
    useNotifications();
  const navigate = useNavigate();
  const triggerRef = useRef(null);
  const lastToastId = useRef(notifications[0]?.id);
  const [isOpen, setIsOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const trigger = triggerRef.current;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!notifications.length) return undefined;
    const latest = notifications[0];
    if (latest.id === lastToastId.current) return undefined;
    lastToastId.current = latest.id;
    setShowToast(true);
    const timeoutId = window.setTimeout(() => setShowToast(false), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [notifications]);

  const latestNotification = notifications[0];

  function openNotification(notification) {
    markRead(notification.id);
    if (!["exchange", "swap", "message"].includes(notification.type) || !notification.actorId) return;
    navigate(`/inbox/${encodeURIComponent(notification.actorId)}`, {
      state: {
        itemName: notification.itemName,
        requestId: notification.reference_id,
      },
    });
    setIsOpen(false);
  }

  return (
    <>
      {showToast && latestNotification && (
        <div className="market-notification-toast" role="status" aria-live="polite">
          <span aria-hidden="true">✦</span>
          <span>{notificationMessage(latestNotification)}</span>
        </div>
      )}

      <div className="notification-area">
        <button
          className="notification-trigger"
          type="button"
          ref={triggerRef}
          aria-expanded={isOpen}
          aria-controls={isOpen ? "notification-feed" : undefined}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span aria-hidden="true">♧</span>
          <span>Notifications</span>
          {unreadCount > 0 && (
            <span className="notification-count" aria-label={`${unreadCount} unread notifications`}>
              {unreadCount}
            </span>
          )}
        </button>

        {isOpen && (
          <section
            className="notification-panel"
            id="notification-feed"
            aria-label="Notification feed"
          >
            <div className="notification-panel-heading">
              <h2>Notifications</h2>
              <button
                className="notification-clear"
                type="button"
                onClick={clearNotifications}
                disabled={!notifications.length}
              >
                Mark all read
              </button>
              <button
                className="notification-close"
                type="button"
                aria-label="Close notifications"
                onClick={() => setIsOpen(false)}
              >
                ×
              </button>
            </div>
            {notifications.length > 0 ? (
              <ul className="notification-list">
                {notifications.map((notification) => (
                  <li
                    className={`notification-entry${notification.readBy.includes(
                      account,
                    ) ? "" : " is-unread"}`}
                    key={notification.id}
                  >
                    <span
                      className={`notification-entry-icon notification-entry-icon--${notification.type}`}
                      aria-hidden="true"
                    >
                      {notification.type === "new_item"
                        ? "＋"
                        : notification.type === "message"
                          ? "✉"
                          : "↔"}
                    </span>
                    <div className="notification-entry-copy">
                      <p>{notificationMessage(notification)}</p>
                      <time dateTime={notification.createdAt}>
                        {formatNotificationTime(notification.createdAt)}
                      </time>
                    </div>
                    {(["exchange", "swap", "message"].includes(notification.type) &&
                      notification.actorId) && (
                      <button
                        type="button"
                        className="notification-open"
                        onClick={() => openNotification(notification)}
                      >
                        Open chat
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="notification-empty">Your updates will appear here.</p>
            )}
          </section>
        )}
      </div>
    </>
  );
}
